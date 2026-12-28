import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

/** The narrowest screen that the design has to fit on. */
const NARROW = { width: 320, height: 664 };

export function checkMenus(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  /** Opens a page and collects every complaint, also one about the policy or about hydration. */
  async function open(path: string, isPhone = true) {
    const context = await browser.newContext(
      isPhone ? { viewport: NARROW, hasTouch: true, isMobile: true } : { viewport: NARROW },
    );
    const page = await context.newPage();
    const problems: string[] = [];
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) problems.push(message.text());
    });
    page.on("pageerror", (error) => problems.push(error.message));
    await page.goto(server.url + path, { waitUntil: "networkidle" });
    return { page, problems, close: () => context.close() };
  }

  const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
  const menu = (page: Page, name: string) => page.getByRole("menu", { name, exact: true });
  const item = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });
  const countMenus = (page: Page) => page.getByRole("menu").count();

  /** The first frame may still have it elsewhere. */
  const expectOnScreen = async (page: Page, name: string) => {
    await expect
      .poll(
        async () => {
          const box = (await menu(page, name).boundingBox())!;
          return {
            left: box.x >= 7,
            top: box.y >= 7,
            right: box.x + box.width <= NARROW.width - 7,
            bottom: box.y + box.height <= NARROW.height - 7,
          };
        },
        { message: name },
      )
      .toEqual({ left: true, top: true, right: true, bottom: true });
  };

  test.each(["/menu", "/menu?theme=dark"])(
    "%s hydrates under a strict policy without a warning, and every menu opens by touch",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      const html = await response.text();
      expect(html).not.toMatch(/<[^>]+\sstyle=/);
      expect(html).toContain('role="menuitemcheckbox"');
      expect(html).toContain('role="menuitemradio"');

      const { page, problems, close } = await open(path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(NARROW.width);
      for (const name of ["내역", "보기 설정", "이동", "숨긴 가게", "메모 메뉴", "모서리"]) {
        await button(page, name).tap();
        await expect.poll(() => menu(page, name).count(), { message: name }).toBe(1);
        await expectOnScreen(page, name);
        await button(page, name).tap();
        await expect.poll(() => countMenus(page), { message: name }).toBe(0);
      }
      expect(problems).toEqual([]);
      await close();
    },
  );

  test.each(["내역", "모서리"])(
    "%s: a finger chooses in a submenu on a screen of 320px",
    async (name) => {
      const { page, problems, close } = await open("/menu");
      await button(page, name).tap();
      await item(page, "분류 바꾸기").tap();
      await expect.poll(() => countMenus(page)).toBe(2);
      await expectOnScreen(page, name);
      await expectOnScreen(page, "분류 바꾸기");
      // The menu cuts off what sticks out of it, such as a long name on one line.
      expect(
        await menu(page, "분류 바꾸기").evaluate((it) => it.scrollWidth - it.clientWidth),
      ).toBe(0);
      // The item that opened it can be pressed again, so nothing may lie on it.
      const [opener, submenu] = await Promise.all([
        item(page, "분류 바꾸기").boundingBox(),
        menu(page, "분류 바꾸기").boundingBox(),
      ]);
      const isAbove = submenu!.y + submenu!.height <= opener!.y + 1;
      const isBelow = submenu!.y >= opener!.y + opener!.height - 1;
      expect(isAbove || isBelow).toBe(true);

      await item(page, "교통").tap();
      await expect.poll(() => page.getByLabel(`${name} 결과`).textContent()).toBe("교통");
      expect(await countMenus(page)).toBe(0);
      expect(problems).toEqual([]);
      await close();
    },
  );

  test("the keyboard goes into a submenu and back, and a disabled item does nothing", async () => {
    const { page, problems, close } = await open("/menu", false);
    const isFocused = (name: string) =>
      item(page, name).evaluate((element) => element === document.activeElement);
    await button(page, "내역").focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => isFocused("고치기")).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused("식비")).toBe(true);
    await page.keyboard.press("Escape");
    await expect.poll(() => isFocused("분류 바꾸기")).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    expect(await isFocused("합치기")).toBe(true);
    await page.keyboard.press("Escape");
    expect(await countMenus(page)).toBe(0);
    expect(await page.getByLabel("내역 결과").isHidden()).toBe(true);
    expect(problems).toEqual([]);
    await close();
  });

  test("items that are on or off, and one of several, keep the menu open", async () => {
    const { page, problems, close } = await open("/menu");
    const result = () => page.getByLabel("보기 결과").textContent();
    expect(await result()).toBe("수입 켬, 최근");
    await button(page, "보기 설정").tap();
    await page.getByRole("menuitemcheckbox", { name: "수입" }).tap();
    await expect.poll(result).toBe("수입 끔, 최근");
    await page.getByRole("menuitemradio", { name: "큰 금액부터" }).tap();
    await expect.poll(result).toBe("수입 끔, 금액");
    expect(await countMenus(page)).toBe(1);
    expect(problems).toEqual([]);
    await close();
  });

  test("a link in a menu from the server goes there without a new document", async () => {
    const { page, problems, close } = await open("/menu");
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await button(page, "이동").tap();
    await item(page, "예산").tap();
    await expect.poll(() => new URL(page.url()).hash).toBe("#budget");
    await expect.poll(() => countMenus(page)).toBe(0);
    await button(page, "이동").tap();
    await item(page, "지난 내역").tap();
    await page.waitForURL("**/list");
    expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
    expect(problems).toEqual([]);
    await close();
  });

  test("choosing in a submenu by touch leaves a text field focused", async () => {
    const { page, problems, close } = await open("/menu");
    const field = page.getByRole("textbox", { name: "메모" });
    const isFocused = () => field.evaluate((element) => element === document.activeElement);
    await field.tap();
    await button(page, "메모 메뉴").tap();
    await item(page, "분류 바꾸기").tap();
    await expect.poll(() => countMenus(page)).toBe(2);
    expect(await isFocused()).toBe(true);
    await item(page, "식비").tap();
    await expect.poll(() => page.getByLabel("메모 메뉴 결과").textContent()).toBe("식비");
    expect(await isFocused()).toBe(true);
    expect(problems).toEqual([]);
    await close();
  });
}
