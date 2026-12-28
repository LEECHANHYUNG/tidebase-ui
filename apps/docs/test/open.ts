import {
  type Browser,
  type BrowserContextOptions,
  type ConsoleMessage,
  chromium,
  type Page,
  type Request,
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

/**
 * Some examples link to articles, and Next.js gets those ahead, with their CSS. The page that
 * shows the examples with styles.css alone never uses that CSS, because a link from there loads
 * the article as a new document. Chrome says so 3 seconds after a page has loaded, so only a
 * slow test hears it. Readers copy the examples, so `prefetch={false}` does not belong in them.
 */
const isAboutLinksInExamples = (message: ConsoleMessage, page: Page) =>
  new URL(page.url()).pathname === "/checks/examples" &&
  /^The resource \S+\/_next\/static\/\S+\.css was preloaded using link preload but not used /.test(
    message.text(),
  );

/**
 * Opens a page and collects every complaint and every script that arrives. A test that needs a
 * browser with other settings brings its own.
 */
export async function open(address: string, options: BrowserContextOptions = {}, own = browser) {
  const context = await own.newContext({ viewport: PHONE, colorScheme: "light", ...options });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("console", (message) => {
    if (!["error", "warning"].includes(message.type())) return;
    if (!isAboutLinksInExamples(message, page)) problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  const scripts: Response[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") scripts.push(response);
  });
  const onTheirWay = new Set<Request>();
  page.on("request", (request) => onTheirWay.add(request));
  page.on("requestfinished", (request) => onTheirWay.delete(request));
  page.on("requestfailed", (request) => onTheirWay.delete(request));
  await page.goto(address, { waitUntil: "networkidle" });
  return {
    page,
    problems,
    /**
     * Waits for all that the page has asked for, also after a press. `networkidle` is about the
     * page as it was opened, so later it is over at once. What has arrived can ask for more.
     */
    settle: async () => {
      do {
        await page.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => setTimeout(done))),
        );
      } while (onTheirWay.size);
    },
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
