import {
  type Browser,
  type BrowserType,
  chromium,
  firefox,
  type LaunchOptions,
  webkit,
} from "playwright";

export type Browsers = Record<"Chromium" | "Firefox" | "Safari", Browser>;

/**
 * Starts every browser, for `beforeAll`.
 *
 * The first page that a browser draws on a new machine has to wait for hundreds of megabytes from
 * the disk, and WebKit looks through all of its plugins. On GitHub that took from 2 to more than
 * 15 seconds, and each time after it one. So it happens here, and not while a test counts the
 * seconds.
 */
export async function startBrowsers(url: string): Promise<Browsers> {
  const start = async (type: BrowserType, options?: LaunchOptions) => {
    const browser = await type.launch(options);
    const page = await browser.newPage();
    // Only the time of `beforeAll` counts.
    await page.goto(url, { timeout: 0 });
    await page.close();
    return browser;
  };
  const [Chromium, Firefox, Safari] = await Promise.all([
    start(chromium),
    // Firefox opens a list of what was sent before under a text field, about 50 ms after
    // something is typed. A press that arrives at that moment never reaches the page.
    start(firefox, { firefoxUserPrefs: { "browser.formfill.enable": false } }),
    start(webkit),
  ]);
  return { Chromium, Firefox, Safari };
}

export const closeBrowsers = (browsers: Browsers | undefined) =>
  Promise.all(Object.values(browsers ?? {}).map((it) => it.close()));
