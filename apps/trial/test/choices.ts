import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

export function checkChoices(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  async function open(path: string) {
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
    return { context, page, problems };
  }

  const group = (page: Page, name: string) => page.getByRole("radiogroup", { name, exact: true });
  const radio = (page: Page, name: string) => page.getByRole("radio", { name, exact: true });
  const chosen = (page: Page, name: string) =>
    group(page, name).locator('[aria-checked="true"]').textContent();
  const answer = (page: Page) => page.getByLabel("받은 답").textContent();
  const errorOf = (page: Page) =>
    page.evaluate(() => document.querySelector("form [id$=-error]")?.textContent ?? "");
  const save = (page: Page) => page.getByRole("button", { name: "저장", exact: true });

  test.each(["/choice", "/choice?theme=dark"])(
    "%s hydrates under a strict policy without a warning, and fits on a narrow screen",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      const html = await response.text();
      expect(html).not.toMatch(/<[^>]+\sstyle=/);
      expect(html).toContain('role="radiogroup"');

      const { context, page, problems } = await open(path);
      await page.getByRole("button", { name: "현금" }).tap();
      await expect
        .poll(() => page.getByRole("button", { name: "현금" }).getAttribute("aria-pressed"))
        .toBe("true");
      await radio(page, "들어온 돈").tap();
      expect(await chosen(page, "읽기 전용")).toBe("나간 돈");
      const lines = await group(page, "분류")
        .getByRole("radio")
        .evaluateAll((all) => new Set(all.map((it) => it.getBoundingClientRect().top)).size);
      expect(lines).toBeGreaterThan(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      expect(problems).toEqual([]);
      await context.close();
    },
  );

  test("a server action gets what was tapped, and its answer keeps the choice", async () => {
    const { context, page, problems } = await open("/choice");
    await radio(page, "기타").tap();
    await save(page).tap();
    await expect.poll(() => errorOf(page)).toBe("더 알맞은 분류를 골라 주세요.");
    expect(await radio(page, "기타").evaluate((it) => it === document.activeElement)).toBe(true);

    await radio(page, "식비").tap();
    await expect.poll(() => errorOf(page)).toBe("");
    await radio(page, "수입").tap();
    await save(page).tap();
    await expect.poll(() => answer(page), { timeout: 5000 }).toBe("1번 in food");
    await expect.poll(() => errorOf(page)).toBe("수입에는 식비를 쓸 수 없어요.");
    // React resets the form once the action is done.
    await page.waitForTimeout(200);
    expect(await errorOf(page)).toBe("수입에는 식비를 쓸 수 없어요.");
    expect([await chosen(page, "종류"), await chosen(page, "분류")]).toEqual(["수입", "식비"]);

    await radio(page, "교통").tap();
    await expect.poll(() => errorOf(page)).toBe("");
    await save(page).tap();
    await expect.poll(() => answer(page), { timeout: 5000 }).toBe("2번 in transport");
    expect(await errorOf(page)).toBe("");

    await radio(page, "지출").tap();
    await page.getByRole("button", { name: "처음으로" }).tap();
    await expect.poll(() => chosen(page, "종류")).toBe("수입");
    expect(problems).toEqual([]);
    await context.close();
  });

  test("filter chips turn on and off by touch", async () => {
    const { context, page, problems } = await open("/choice");
    const filters = page.getByRole("group", { name: "볼 분류" });
    const on = () => page.getByLabel("켠 분류").textContent();
    for (const name of ["여가", "식비", "여가"]) {
      await filters.getByRole("button", { name }).tap();
    }
    await expect.poll(on).toBe("food");
    expect(problems).toEqual([]);
    await context.close();
  });
}
