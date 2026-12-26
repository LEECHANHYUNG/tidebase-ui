import {
  type Browser,
  type BrowserContextOptions,
  chromium,
  type Page,
  type Response,
} from "playwright";
import { afterAll, beforeAll } from "vitest";

let browser: Browser;

/** Call it once in a test file that opens pages. */
export function useBrowser() {
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(() => browser?.close());
}

export const PHONE = { width: 390, height: 664 };
export const DESKTOP = { width: 1280, height: 900 };

/** Opens a page and collects every complaint and every script that arrives. */
export async function open(address: string, options: BrowserContextOptions = {}) {
  const context = await browser.newContext({ viewport: PHONE, colorScheme: "light", ...options });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  const scripts: Response[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") scripts.push(response);
  });
  await page.goto(address, { waitUntil: "networkidle" });
  return {
    page,
    problems,
    /**
     * Fails if one of them cannot be read. Nothing is read before, because a page that closes
     * while it is being read fails too, and most tests have nobody to hear that.
     */
    readScripts: async () => (await Promise.all(scripts.map((script) => script.text()))).join("\n"),
    close: () => context.close(),
  };
}

/** Stops everything that moves at its start, so that two looks at it can be compared. */
export const holdStill = (page: Page) =>
  page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      animation.pause();
      animation.currentTime = 0;
    }
  });
