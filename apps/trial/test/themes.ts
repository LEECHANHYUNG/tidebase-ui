import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Theme, themeCookieName } from "@tidebase-ui/react";
import { type Browser, type BrowserContext, chromium, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { startNext } from "./server";
import { startSlowProxy } from "./slow-proxy";

/** What the background of the page looks like, as pixels of the pictures in docs/design. */
const PAGE = { light: [243, 231, 238], dark: [20, 12, 20] };

type Color = keyof typeof PAGE;
interface Frame {
  state: DocumentReadyState;
  background: string;
  scheme: string;
}
declare global {
  interface Window {
    frames_: Frame[];
  }
}

/** Notes what is about to be drawn, in every frame from the first one on. */
function recordFrames() {
  window.frames_ = [];
  const look = () => {
    if (document.body) {
      window.frames_.push({
        state: document.readyState,
        background: getComputedStyle(document.body).backgroundColor,
        scheme: getComputedStyle(document.documentElement).colorScheme,
      });
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/** The colors in the frames, each one once. A color that is written in another way is the same. */
async function looksOf(page: Page, frames: Frame[]) {
  const looks = new Set<string>();
  for (const { background, scheme } of frames) looks.add(`${background}|${scheme}`);
  return Promise.all(
    [...looks].map(async (look) => {
      const [color, scheme] = look.split("|") as [string, string];
      return `${await themeOf(page, color)} ${scheme}`;
    }),
  );
}

/**
 * The theme whose page has this color, or else its pixel. Next.js writes `oklch()` in
 * another notation, which can round to a pixel that is one step off.
 */
async function themeOf(page: Page, color: string): Promise<string> {
  const pixel = await page.evaluate((color) => {
    const canvas = document.createElement("canvas").getContext("2d")!;
    canvas.fillStyle = color;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data];
  }, color);
  const found = Object.entries(PAGE).find(([, expected]) =>
    [...expected, 255].every((value, index) => Math.abs(value - pixel[index]!) <= 2),
  );
  return found?.[0] ?? pixel.join();
}

/** What a visitor chose before, the setting of the device, and what they have to see. */
const visits: { saved: Theme | "purple" | undefined; device: Color; seen: Color }[] = [
  { saved: "dark", device: "light", seen: "dark" },
  { saved: "light", device: "dark", seen: "light" },
  { saved: "system", device: "dark", seen: "dark" },
  { saved: "system", device: "light", seen: "light" },
  { saved: undefined, device: "dark", seen: "dark" },
  { saved: "purple", device: "light", seen: "light" },
];
const paths = ["/theme/server", "/theme/static"];
const everyVisit = paths.flatMap((path) => visits.map((visit) => ({ path, ...visit })));

export function checkThemes(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let slow: Awaited<ReturnType<typeof startSlowProxy>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
    slow = await startSlowProxy(server.url);
  });
  afterAll(async () => {
    await browser?.close();
    await slow?.stop();
    await server?.stop();
  });

  interface Visitor {
    saved?: string | undefined;
    device: Color;
    /** Seconds from now. */
    expires?: number;
    javaScriptEnabled?: boolean;
  }

  async function visit({ saved, device, expires, javaScriptEnabled = true }: Visitor) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 664 },
      colorScheme: device,
      javaScriptEnabled,
    });
    if (saved) {
      await context.addCookies([
        {
          name: themeCookieName,
          value: saved,
          url: server.url,
          ...(expires && { expires: Date.now() / 1000 + expires }),
        },
      ]);
    }
    const page = await context.newPage();
    const problems: string[] = [];
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    return { context, page, problems };
  }

  const background = async (page: Page) =>
    themeOf(page, await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
  /** Every frame so far, and a few more. */
  const framesOf = async (page: Page) => {
    await page.waitForTimeout(100);
    return page.evaluate(() => window.frames_);
  };
  const current = (page: Page) => page.getByLabel("지금 테마").textContent();
  /** Pressing works, so React has taken over. */
  async function hydrated(page: Page) {
    await expect
      .poll(async () => {
        await page.getByRole("button", { name: "더하기" }).click();
        return page.getByLabel("누른 횟수").textContent();
      })
      .not.toBe("0번");
  }
  const savedIn = async (context: BrowserContext) =>
    (await context.cookies()).find(({ name }) => name === themeCookieName);

  test.each(everyVisit)(
    "$path hydrates without a warning: saved $saved, device $device",
    async ({ path, saved, device, seen }) => {
      const { context, page, problems } = await visit({ saved, device });
      await page.goto(server.url + path);
      await hydrated(page);
      expect(await background(page)).toBe(seen);
      expect(await current(page)).toBe(saved === "purple" ? "system" : (saved ?? "system"));
      expect(problems).toEqual([]);
      await context.close();
    },
  );

  // The rest is about what a product serves. `next dev` builds every page on request.
  if (mode === "dev") return;

  describe("no frame ever has the wrong color", () => {
    test.each(everyVisit)(
      "$path on a slow connection: saved $saved, device $device",
      async ({ path, saved, device, seen }) => {
        const { context, page, problems } = await visit({ saved, device });
        await page.addInitScript(recordFrames);
        let held = 0;
        await page.route(/\.js(\?|$)/, async (route) => {
          held++;
          await new Promise((done) => setTimeout(done, 600));
          await route.continue();
        });
        await page.goto(slow.url + path, { waitUntil: "commit" });
        await hydrated(page);
        const frames = await framesOf(page);

        // Or else nothing was drawn before the page was complete, and nothing was tested.
        expect(held).toBeGreaterThan(0);
        expect(frames.filter(({ state }) => state === "loading").length).toBeGreaterThan(3);
        expect(frames.filter(({ state }) => state === "complete").length).toBeGreaterThan(3);
        expect(await looksOf(page, frames)).toEqual([`${seen} ${seen}`]);
        expect(problems).toEqual([]);
        await context.close();
      },
    );

    test.each(paths)("%s when none of the JavaScript files arrive", async (path) => {
      const { context, page } = await visit({ saved: "dark", device: "light" });
      await page.addInitScript(recordFrames);
      await page.route(/\.js(\?|$)/, (route) => route.abort());
      await page.goto(slow.url + path);
      const frames = await framesOf(page);
      expect(await looksOf(page, frames)).toEqual(["dark dark"]);
      await context.close();
    });

    test.each([
      { path: "/theme/server", saved: "dark", device: "light", seen: "dark" },
      { path: "/theme/server", saved: "light", device: "dark", seen: "light" },
      { path: "/theme/server", saved: "system", device: "dark", seen: "dark" },
      { path: "/theme/server", saved: undefined, device: "dark", seen: "dark" },
      { path: "/theme/static", saved: undefined, device: "dark", seen: "dark" },
      { path: "/theme/static", saved: undefined, device: "light", seen: "light" },
    ] as const)(
      "$path without JavaScript: saved $saved, device $device",
      async ({ path, saved, device, seen }) => {
        const { context, page } = await visit({ saved, device, javaScriptEnabled: false });
        await page.goto(server.url + path);
        expect(await background(page)).toBe(seen);
        await context.close();
      },
    );
  });

  test("the static page is made ahead of time, the same for everyone", async () => {
    const manifest = JSON.parse(
      readFileSync(join(import.meta.dirname, "../.next/prerender-manifest.json"), "utf8"),
    ) as { routes: Record<string, unknown> };
    expect(Object.keys(manifest.routes)).toContain("/theme/static");
    expect(Object.keys(manifest.routes)).not.toContain("/theme/server");
    const read = async (path: string, theme: Theme) => {
      const headers = { cookie: `${themeCookieName}=${theme}` };
      return (await fetch(server.url + path, { headers })).text();
    };
    expect(await read("/theme/static", "dark")).toBe(await read("/theme/static", "light"));
    expect(await read("/theme/server", "dark")).toContain('data-theme="dark"');
    expect(await read("/theme/server", "light")).toContain('data-theme="light"');
  });

  test.each(paths)("%s keeps a theme that was just chosen, also after a reload", async (path) => {
    const { context, page, problems } = await visit({ device: "light" });
    await page.addInitScript(recordFrames);
    await page.goto(server.url + path);
    await hydrated(page);
    await page.getByRole("button", { name: "어둡게", exact: true }).click();
    expect(await background(page)).toBe("dark");
    await expect.poll(() => current(page)).toBe("dark");

    await page.goto(slow.url + path);
    await hydrated(page);
    const frames = await framesOf(page);
    expect(await looksOf(page, frames)).toEqual(["dark dark"]);
    expect(await current(page)).toBe("dark");

    await page.getByRole("button", { name: "기기 설정", exact: true }).click();
    expect(await background(page)).toBe("light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect.poll(() => background(page)).toBe("dark");
    expect(problems).toEqual([]);
    await context.close();
  });

  // React then draws the page again from the code, where `<html>` says `system`.
  test.each([
    { saved: "dark", device: "light", seen: "dark" },
    { saved: "light", device: "dark", seen: "light" },
    { saved: undefined, device: "dark", seen: "dark" },
  ] as const)(
    "a hydration error of the product changes no color: saved $saved, device $device",
    async ({ saved, device, seen }) => {
      const { context, page, problems } = await visit({ saved, device });
      await page.addInitScript(recordFrames);
      for (const load of [() => page.goto(`${slow.url}/theme/broken`), () => page.reload()]) {
        problems.length = 0;
        await load();
        await hydrated(page);
        const frames = await framesOf(page);
        // Or else React had no reason to start over, and nothing was tested.
        expect(problems.join()).toContain("#418");
        expect(await page.getByText("브라우저가 그린 글자").count()).toBe(1);
        expect(frames.filter(({ state }) => state === "loading").length).toBeGreaterThan(3);
        expect(await looksOf(page, frames)).toEqual([`${seen} ${seen}`]);
        expect(await current(page)).toBe(saved ?? "system");
      }
      await context.close();
    },
  );

  describe("in a browser that keeps a page in memory after leaving it", () => {
    let remembering: Browser;
    // Playwright turns that off. Its smaller Chromium for tests cannot do it at all, so this
    // takes the whole one. Starting it can take longer than a test may.
    beforeAll(async () => {
      remembering = await chromium.launch({
        channel: "chromium",
        ignoreDefaultArgs: ["--disable-back-forward-cache"],
      });
    });
    afterAll(() => remembering?.close());

    test("going back shows the theme that was chosen on the next page", async () => {
      const page = await remembering.newPage({ colorScheme: "light" });
      await page.addInitScript(recordFrames);
      await page.goto(`${server.url}/theme/static`);
      await hydrated(page);
      await page.evaluate(() => {
        addEventListener("pageshow", ({ persisted }) => {
          if (persisted) window.frames_ = [];
        });
      });
      await page.getByRole("link", { name: "다음 페이지로" }).click();
      await page.waitForURL("**/theme/static?again");
      await hydrated(page);
      await page.getByRole("button", { name: "어둡게", exact: true }).click();

      // `page.goBack()` waits for a page that loads, and this one does not. The answer to
      // `evaluate` can get lost with the page.
      await page.evaluate(() => history.back()).catch(() => {});
      await expect.poll(() => page.url()).toBe(`${server.url}/theme/static`);
      // The count is still there, so this is the page from before and not a new one.
      expect(await page.getByLabel("누른 횟수").textContent()).not.toBe("0번");
      const frames = await framesOf(page);
      expect(frames.length).toBeGreaterThan(0);
      expect(await looksOf(page, frames)).toEqual(["dark dark"]);
      expect(await current(page)).toBe("dark");
      await page.close();
    });
  });

  // Safari keeps a cookie from a script for 7 days, so every visit has to start them anew.
  test.each(paths)("%s saves the theme again on every visit", async (path) => {
    const { context, page } = await visit({ saved: "dark", device: "light", expires: 3600 });
    await page.goto(server.url + path);
    const cookie = await savedIn(context);
    expect(cookie).toMatchObject({ value: "dark", path: "/", sameSite: "Lax" });
    const days = (cookie!.expires - Date.now() / 1000) / 86_400;
    expect(days).toBeGreaterThan(300);
    await context.close();
  });
}
