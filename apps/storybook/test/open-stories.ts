import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { AxeResults } from "axe-core";
import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll } from "vitest";
import { BASE, built, serve } from "./serve";

const index: { entries: Record<string, { title: string }> } = JSON.parse(
  readFileSync(join(built, "index.json"), "utf8"),
);
/** The sample screens, in every story below "Screens/". */
export const screens = Object.keys(index.entries).filter((id) =>
  index.entries[id]!.title.startsWith("Screens/"),
);
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
export const themes = ["light", "dark"] as const;
export type Theme = (typeof themes)[number];

/** Opens stories of the built Storybook while the tests of a file run. */
export function openStories() {
  const server = serve();
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch();
  });
  afterAll(() => browser?.close());

  return {
    /** All of Storybook, with its sidebar. */
    async openAll(story: string) {
      // The sidebar holds only the stories that it has room for.
      const page = await browser.newPage({ viewport: { width: 1280, height: 3000 } });
      await page.goto(`${server.origin}${BASE}?path=/story/${story}`);
      return page;
    },
    async open(story: string, width = 390) {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      const problems: string[] = [];
      page.on("console", (message) => {
        if (["error", "warning"].includes(message.type())) problems.push(message.text());
      });
      page.on("pageerror", (error) => problems.push(error.message));
      await page.goto(`${server.origin}${BASE}iframe.html?id=${story}&viewMode=story`, {
        waitUntil: "networkidle",
      });
      await page.locator("section[data-theme] > *").last().waitFor();
      await page.evaluate(() => document.fonts.ready);
      return { page, problems };
    },
  };
}

export const inTheme = (page: Page, theme: Theme) => page.locator(`section[data-theme=${theme}]`);

export async function findViolations(page: Page, theme: Theme) {
  await page.evaluate(axe);
  // One theme at a time: a product has one screen on the page, with one set of tabs.
  const { violations } = await page.evaluate(
    (selector) =>
      (
        window as unknown as { axe: { run(on: string, options: object): Promise<AxeResults> } }
      ).axe.run(selector, { rules: { "target-size": { enabled: true } } }),
    `section[data-theme=${theme}]`,
  );
  return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`));
}
