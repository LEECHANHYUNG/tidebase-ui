import {
  type Browser,
  type BrowserContextOptions,
  type BrowserType,
  chromium,
  firefox,
  type Page,
  webkit,
} from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

export function checkChecks(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  async function visit(options: BrowserContextOptions = {}, other?: Browser) {
    const context = await (other ?? browser).newContext({
      viewport: { width: 390, height: 664 },
      ...options,
    });
    const page = await context.newPage();
    const problems: string[] = [];
    page.on("console", (message) => {
      // Firefox says this about every page of the development server, also those without a field.
      if (message.text().includes("execution of microtasks on this page was reordered")) return;
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    return { context, page, problems };
  }

  const box = (page: Page, name: string) => page.getByLabel(name, { exact: true });
  const text = (page: Page, name: string) => page.getByText(name, { exact: true });
  const save = (page: Page) => page.getByRole("button", { name: "저장", exact: true });
  const said = (page: Page, name: string) => page.getByLabel(name, { exact: true }).textContent();
  const isReady = (page: Page) =>
    box(page, "약관에 동의").evaluate((it) =>
      Object.keys(it).some((key) => key.startsWith("__react")),
    );

  const everywhere: [string, BrowserType, string][] = [
    ["Chromium", chromium, "/check"],
    ["Chromium", chromium, "/check?theme=dark"],
    ["Firefox", firefox, "/check"],
    ["Safari", webkit, "/check"],
  ];
  test.each(everywhere)(
    "in %s it hydrates under a strict policy without a warning, and is sent",
    async (_name, type, path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      expect(await response.text()).not.toMatch(/<[^>]+\sstyle=/);

      const other = await type.launch();
      try {
        const { page, problems } = await visit(
          type === firefox ? {} : { hasTouch: true, isMobile: true },
          other,
        );
        const press = (name: string) =>
          type === firefox ? text(page, name).click() : text(page, name).tap();
        await page.goto(server.url + path, { waitUntil: "networkidle" });
        await expect.poll(() => isReady(page)).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

        await save(page).click();
        await expect.poll(() => text(page, "동의해야 저장할 수 있어요.").count()).toBe(1);
        await expect.poll(() => text(page, "하나 이상 골라 주세요.").count()).toBe(1);
        expect(await box(page, "약관에 동의").evaluate((it) => it === document.activeElement)).toBe(
          true,
        );
        for (const name of ["약관에 동의", "지출 알림", "읽기 전용", "토요일", "일요일"]) {
          await press(name);
        }
        await save(page).click();
        await expect.poll(() => said(page, "받은 답"), { timeout: 5000 }).toBe("1번");
        expect(await said(page, "보낸 값")).toBe("on /  / on / sat+sun");
        // React has reset the form by now, and everything is as the user left it.
        expect(await text(page, "일요일은 이미 쉬는 날이에요.").count()).toBe(1);
        expect(await box(page, "일요일").isChecked()).toBe(true);
        expect(await box(page, "지출 알림").isChecked()).toBe(false);
        await press("일요일");
        await expect.poll(() => text(page, "일요일은 이미 쉬는 날이에요.").count()).toBe(0);
        await save(page).click();
        await expect.poll(() => said(page, "받은 답"), { timeout: 5000 }).toBe("2번");
        expect(await said(page, "보낸 값")).toBe("on /  / on / sat");

        await press("역 앞 빵집");
        await press("예산 정하기");
        expect(await said(page, "제품이 아는 값")).toBe("모퉁이 식당+역 앞 빵집 / true");
        expect(await box(page, "모두").isChecked()).toBe(true);
        expect(problems).toEqual([]);
      } finally {
        await other.close();
      }
    },
  );

  test("what is pressed before React arrives is kept, except for what is read-only", async () => {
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
    await page.goto(`${server.url}/check`, { waitUntil: "commit" });
    const names = ["약관에 동의", "지출 알림", "읽기 전용", "금요일", "역 앞 빵집", "예산 정하기"];
    for (const name of names) await text(page, name).click();
    // Or else React was there already, and nothing was tested.
    expect(held).toBeGreaterThan(0);
    expect(await isReady(page)).toBe(false);
    release();
    await expect.poll(() => isReady(page), { timeout: 5000 }).toBe(true);
    await expect.poll(() => said(page, "제품이 아는 값")).toBe("모퉁이 식당+역 앞 빵집 / true");
    expect(await box(page, "모두").isChecked()).toBe(true);
    await save(page).click();
    await expect.poll(() => said(page, "보낸 값"), { timeout: 5000 }).toBe("on /  / on / fri");
    expect(problems).toEqual([]);
    await context.close();
  });
}
