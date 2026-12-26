import { type Browser, type BrowserContextOptions, chromium, type Page } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

export function checkForms(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  async function visit(options: BrowserContextOptions = {}) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 664 },
      hasTouch: true,
      isMobile: true,
      ...options,
    });
    const page = await context.newPage();
    const problems: string[] = [];
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    return { context, page, problems };
  }

  const shop = (page: Page) => page.getByRole("textbox", { name: "가게", exact: true });
  const memo = (page: Page) => page.getByRole("textbox", { name: "메모", exact: true });
  const save = (page: Page) => page.getByRole("button", { name: "저장", exact: true });
  const answers = (page: Page) => page.getByLabel("받은 답").textContent();
  const isFocused = (page: Page) =>
    shop(page).evaluate((element) => element === document.activeElement);
  /** The error that belongs to the field, if there is one. */
  const errorOf = (page: Page) =>
    shop(page).evaluate((element) =>
      (element.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .filter((id) => id.endsWith("-error"))
        .map((id) => document.getElementById(id)?.textContent)
        .join(),
    );

  test.each(["/form", "/form?theme=dark"])(
    "%s hydrates under a strict policy without a warning",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      const html = await response.text();
      expect(html).not.toMatch(/<[^>]+\sstyle=/);
      expect(html).toContain("필수");

      const { context, page, problems } = await visit();
      await page.goto(server.url + path, { waitUntil: "networkidle" });
      await save(page).tap();
      await expect.poll(() => errorOf(page)).toBe("가게를 적어 주세요.");
      expect(await isFocused(page)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      expect(problems).toEqual([]);
      await context.close();
    },
  );

  test("a server action: the button waits, the error stays, and so does what was typed", async () => {
    const { context, page, problems } = await visit();
    await page.goto(`${server.url}/form`, { waitUntil: "networkidle" });
    await shop(page).fill("금지");
    await shop(page).press("Enter");
    await expect.poll(() => errorOf(page)).toBe("쓸 수 없는 이름이에요.");
    expect(await answers(page)).toBe("0번");

    await shop(page).fill("없는 가게");
    await memo(page).fill("첫 줄\n둘째 줄");
    await shop(page).press("Enter");
    await expect.poll(() => save(page).getAttribute("aria-disabled")).toBe("true");
    // Again, while it is being saved.
    await shop(page).press("Enter");
    await save(page).tap({ force: true });
    await expect.poll(() => answers(page), { timeout: 5000 }).toBe("1번");
    expect(await errorOf(page)).toBe("없는 가게예요.");
    expect(await shop(page).inputValue()).toBe("없는 가게");
    expect(await memo(page).inputValue()).toBe("첫 줄\n둘째 줄");

    // The same answer once more, after a change that has hidden the first one.
    await shop(page).fill("없는 가게 2");
    await expect.poll(() => errorOf(page)).toBe("");
    await save(page).tap();
    await expect.poll(() => answers(page), { timeout: 5000 }).toBe("2번");
    expect(await errorOf(page)).toBe("없는 가게예요.");

    await page.getByRole("button", { name: "처음으로" }).tap();
    await expect.poll(() => errorOf(page)).toBe("");
    await shop(page).fill("모퉁이 식당");
    await save(page).tap();
    await expect.poll(() => answers(page), { timeout: 5000 }).toBe("3번");
    expect(await errorOf(page)).toBe("");
    expect(await shop(page).inputValue()).toBe("");
    expect(problems).toEqual([]);
    await context.close();
  });

  test("what was typed before React arrives is still there, and is checked from then on", async () => {
    const { context, page, problems } = await visit();
    let release = () => {};
    const released = new Promise<void>((done) => {
      release = done;
    });
    let held = 0;
    await page.route(/\.js(\?|$)/, async (route) => {
      held++;
      await released;
      await route.continue();
    });
    await page.goto(`${server.url}/form`, { waitUntil: "commit" });
    await shop(page).fill("금지");
    await memo(page).fill("먼저 친 말");
    await page.getByRole("searchbox").fill("커피");
    // Or else React was there already, and nothing was tested.
    expect(held).toBeGreaterThan(0);
    const isReady = () =>
      shop(page).evaluate((it) => Object.keys(it).some((key) => key.startsWith("__react")));
    expect(await isReady()).toBe(false);
    release();
    await expect.poll(isReady, { timeout: 5000 }).toBe(true);
    await save(page).tap();
    await expect.poll(() => errorOf(page)).toBe("쓸 수 없는 이름이에요.");
    expect(await shop(page).inputValue()).toBe("금지");
    expect(await memo(page).inputValue()).toBe("먼저 친 말");
    // This one is held by React, which has to take over what is there.
    expect(await page.getByRole("searchbox").inputValue()).toBe("커피");
    await page.getByRole("searchbox").press("Enter");
    await expect.poll(() => page.getByLabel("찾은 말").textContent()).toBe("커피");
    expect(problems).toEqual([]);
    await context.close();
  });

  test("without JavaScript the form still works, and the answer has the error in place", async () => {
    const { context, page } = await visit({ javaScriptEnabled: false });
    await page.goto(`${server.url}/form`);
    await shop(page).fill("없는 가게");
    await save(page).tap();
    await expect.poll(() => page.content(), { timeout: 5000 }).toContain("없는 가게예요.");
    expect(await shop(page).inputValue()).toBe("없는 가게");
    await expect.poll(() => shop(page).getAttribute("aria-invalid")).toBe("true");
    const { id, describedBy } = await shop(page).evaluate((it) => ({
      id: it.id,
      describedBy: it.getAttribute("aria-describedby") ?? "",
    }));
    expect(await page.locator(`label[for="${id}"]`).count()).toBe(1);
    const texts = await Promise.all(
      describedBy.split(" ").map((it) => page.locator(`[id="${it}"]`).textContent()),
    );
    expect(texts).toEqual(["영수증에 적힌 이름", "없는 가게예요."]);
    await context.close();
  });
}
