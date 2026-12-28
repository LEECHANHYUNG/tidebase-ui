import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";
import type { Input, MediaSettings } from "./test/commands.ts";
import type { fixtures } from "./test/fixture.tsx";

/** Renders a fixture in Node, where there is no document, like a real server. */
const renderOnServer: BrowserCommand<[name: keyof typeof fixtures]> = async ({ project }, name) => {
  const { render } = await project.import<typeof import("./test/server.tsx")>(
    `${import.meta.dirname}/test/server.tsx`,
  );
  return render(name);
};

/** What CSS calls each setting. The values have the same names. */
const mediaFeatures = {
  colorScheme: "prefers-color-scheme",
  forcedColors: "forced-colors",
  reducedMotion: "prefers-reduced-motion",
} satisfies Record<keyof MediaSettings, string>;

/**
 * Turns on settings of the operating system, such as high contrast. Tests run in a frame,
 * and Firefox tells a frame about a new color scheme some time after the page around it.
 */
const emulateMedia: BrowserCommand<[settings: MediaSettings]> = async (
  { page, frame },
  settings,
) => {
  await page.emulateMedia(settings);
  const query = Object.entries(settings)
    .map(([name, value]) => `(${mediaFeatures[name as keyof MediaSettings]}: ${value})`)
    .join(" and ");
  await (await frame()).waitForFunction((it) => matchMedia(it).matches, query, { timeout: 5000 });
};

/** Moves the mouse onto the only match and, if asked, presses without letting go. */
export const holdMouse: BrowserCommand<[selector: string, press: boolean]> = async (
  { page, iframe },
  selector,
  press,
) => {
  await iframe.locator(selector).hover();
  if (press) await page.mouse.down();
};

/**
 * Lets go and moves the mouse to the place that test/setup.ts keeps free for it. Not off the
 * page: Firefox sometimes misses that, and keeps showing hover. It also needs a moment to
 * notice the move, so this waits until the mouse has arrived.
 */
export const releaseMouse: BrowserCommand<[]> = async ({ page, frame }) => {
  await page.mouse.up();
  await page.mouse.move(0, 0);
  await (await frame()).waitForFunction(
    () => document.querySelector("[data-mouse-rest]:hover"),
    undefined,
    { timeout: 5000 },
  );
};

/** Moves in a straight line, at the speed of a hand. */
export const glideMouse: BrowserCommand<
  [from: [number, number], to: [number, number], duration: number]
> = async ({ page, iframe }, from, to, duration) => {
  const { x: left, y: top } = (await iframe.owner().boundingBox()) ?? { x: 0, y: 0 };
  const steps = Math.ceil(duration / 20);
  const start = Date.now();
  for (let step = 0; step <= steps; step++) {
    const [x, y] = [0, 1].map((axis) => {
      const [first = 0, last = 0] = [from[axis], to[axis]];
      return first + ((last - first) * step) / steps;
    }) as [number, number];
    await page.mouse.move(left + x, top + y);
    await new Promise((done) => setTimeout(done, start + (step + 1) * 20 - Date.now()));
  }
};

/**
 * Presses the only match, and what comes to that place, as often as asked and without a pause.
 * As with a real mouse, the browser begins to count again after three, or if the mouse moves.
 */
export const pressOften: BrowserCommand<
  [selector: string, times: number, isShaky?: boolean]
> = async ({ page, iframe }, selector, times, isShaky = false) => {
  const box = await iframe.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not on the page.`);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  for (let count = 0; count < times; count++) {
    const clickCount = isShaky ? 1 : (count % 3) + 1;
    await page.mouse.move(x + (isShaky ? (count % 2) * 6 : 0), y);
    await page.mouse.down({ clickCount });
    await page.mouse.up({ clickCount });
    await page.waitForTimeout(60);
  }
};

/**
 * Presses and lets go at a place in the frame. Unlike a click on an element it never scrolls to
 * anything first.
 */
const pressAt: BrowserCommand<[x: number, y: number]> = async ({ page, iframe }, x, y) => {
  const frame = await iframe.owner().boundingBox();
  if (!frame) throw new Error("The frame of the tests does not show.");
  await page.mouse.move(frame.x + x, frame.y + y);
  await page.mouse.down();
  await page.mouse.up();
};

/** Real input at set times, also while the page stands still and cannot answer. */
const pressOnTime: BrowserCommand<[inputs: Input[]]> = async ({ page, iframe }, inputs) => {
  const frame = await iframe.owner().boundingBox();
  if (!frame) throw new Error("The frame of the tests does not show.");
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const isTouch = inputs.some(({ by }) => by === "touch");
  const devtools = isTouch ? await page.context().newCDPSession(page) : undefined;
  const touch = (type: "touchStart" | "touchEnd", touchPoints: { x: number; y: number }[]) =>
    devtools?.send("Input.dispatchTouchEvent", { type, touchPoints });
  await devtools?.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await Promise.all(
    inputs.map(async ({ after, at = [0, 0], to, by, hold = 0 }) => {
      const [x, y] = [frame.x + at[0], frame.y + at[1]];
      await wait(after);
      // Not one after the other: each of them ends only when the page has answered.
      const sent: unknown[] = [];
      if (by === "mouse") sent.push(page.mouse.move(x, y), page.mouse.down());
      else sent.push(by === "touch" ? touch("touchStart", [{ x, y }]) : page.keyboard.down(by));
      if (hold) await wait(hold);
      if (to) sent.push(page.mouse.move(frame.x + to[0], frame.y + to[1]));
      if (by === "mouse") sent.push(page.mouse.up());
      else sent.push(by === "touch" ? touch("touchEnd", []) : page.keyboard.up(by));
      await Promise.all(sent);
    }),
  );
  await devtools?.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await devtools?.detach();
};

/** What the pages of the tests load. Without the list Vite finds it late, and reloads them. */
export const optimizeDeps = {
  include: [
    "axe-core",
    "lucide-react",
    "react",
    "react/jsx-runtime",
    "react/jsx-dev-runtime",
    "react-dom",
    "react-dom/client",
    "react-dom/server",
  ],
};

/**
 * Firefox opens a list of what was sent before under a text field, about 50 ms after something is
 * typed. A press that arrives at that moment never reaches the page, only its end does. Nobody is
 * that fast, but a test is.
 */
const launchOptions = { firefoxUserPrefs: { "browser.formfill.enable": false } };

/** Chromium, unless a script asks for "firefox" or "webkit". */
const browser = (process.env.TEST_BROWSER ?? "chromium") as "chromium" | "firefox" | "webkit";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["test/**/*.test.ts"],
          exclude: ["test/**/*.{browser,visual}.test.*"],
        },
      },
      {
        optimizeDeps,
        test: {
          name: "browser",
          include: ["test/**/*.browser.test.{ts,tsx}"],
          setupFiles: ["test/setup.ts"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright({ launchOptions }),
            instances: [{ browser, viewport: { width: 390, height: 664 } }],
            commands: {
              renderOnServer,
              emulateMedia,
              holdMouse,
              releaseMouse,
              glideMouse,
              pressOften,
              pressAt,
              pressOnTime,
            },
          },
        },
      },
    ],
  },
});
