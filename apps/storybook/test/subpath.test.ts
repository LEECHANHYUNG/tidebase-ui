import { type Browser, chromium } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { BASE, serve } from "./serve";

const server = serve();
let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(() => browser?.close());

test("the built Storybook works below the address of a repository", async () => {
  const page = await browser.newPage();
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (response) => {
    if (!response.ok()) problems.push(`${response.status()} ${response.url()}`);
  });
  page.on("request", (request) => {
    const url = request.url();
    if (/^https?:/.test(url) && !url.startsWith(server.origin + BASE)) problems.push(url);
  });
  await page.goto(`${server.origin}${BASE}?path=/story/button--bold`);
  const story = page.frameLocator("#storybook-preview-iframe");
  const light = story.getByRole("region", { name: "light" }).getByRole("button", { name: "brand" });
  await light.waitFor();
  // The CSS arrived as well.
  expect(await light.evaluate((it) => getComputedStyle(it).borderRadius)).toBe("9999px");
  await page.getByText("Playground", { exact: true }).first().click();
  await story.getByRole("button", { name: "저장" }).first().waitFor();
  expect(problems).toEqual([]);
});
