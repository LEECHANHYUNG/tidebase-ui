import { type Browser, chromium } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

export function checkLists(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  test.each(["/list", "/list?theme=dark"])(
    "%s hydrates under a strict policy without a warning, fits, and opens by touch",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      const html = await response.text();
      expect(html).not.toMatch(/<[^>]+\sstyle=/);
      expect(html).toContain("−8,500원");

      const context = await browser.newContext({
        // The narrowest screen that the design has to fit on.
        viewport: { width: 320, height: 664 },
        hasTouch: true,
        isMobile: true,
      });
      const page = await context.newPage();
      const problems: string[] = [];
      page.on("console", (message) => {
        if (["error", "warning"].includes(message.type())) problems.push(message.text());
      });
      page.on("pageerror", (error) => problems.push(error.message));
      await page.goto(server.url + path, { waitUntil: "networkidle" });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

      // Close to the edge of the row, far from any text.
      const button = page.getByRole("button", { name: /모퉁이책방/ });
      const { height } = (await button.boundingBox())!;
      await button.tap({ position: { x: 3, y: height / 2 } });
      await expect.poll(() => button.textContent()).toContain("1번 누름");
      await page.getByRole("link", { name: "12월 월급 수입 +2,850,000원", exact: true }).tap();
      await expect.poll(() => new URL(page.url()).hash).toBe("#salary");
      expect(problems).toEqual([]);
      await context.close();
    },
  );
}
