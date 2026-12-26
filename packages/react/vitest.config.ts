import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";
import type { MediaSettings } from "./test/commands.ts";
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
const holdMouse: BrowserCommand<[selector: string, press: boolean]> = async (
  { page, iframe },
  selector,
  press,
) => {
  await iframe.locator(selector).hover();
  if (press) await page.mouse.down();
};

/** Lets go and moves the mouse off the page. At (0, 0) it would be on what is drawn there. */
const releaseMouse: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.up();
  await page.mouse.move(-1, -1);
};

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
          exclude: ["test/**/*.browser.test.*"],
        },
      },
      {
        optimizeDeps: {
          include: [
            "axe-core",
            "lucide-react",
            "react",
            "react/jsx-runtime",
            "react/jsx-dev-runtime",
            "react-dom",
            "react-dom/client",
          ],
        },
        test: {
          name: "browser",
          include: ["test/**/*.browser.test.{ts,tsx}"],
          setupFiles: ["test/setup.ts"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser, viewport: { width: 390, height: 664 } }],
            commands: { renderOnServer, emulateMedia, holdMouse, releaseMouse },
          },
        },
      },
    ],
  },
});
