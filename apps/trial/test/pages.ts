import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

export function checkPages(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  /** Opens a page on a phone-sized touch screen and collects every complaint. */
  async function open(path: string) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 664 },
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
    return { page, problems };
  }

  const box = async (page: Page, role: "menu" | "button", name: string) => {
    const found = await page.getByRole(role, { name, exact: true }).boundingBox();
    if (!found) throw new Error(`${role} "${name}" is not on the page`);
    return found;
  };

  const settle = (page: Page) =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );

  async function drag(page: Page, x: number, from: number, to: number, holdMs = 0) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: y === undefined ? [] : [{ x, y }],
      });
    await send("touchStart", from);
    for (let step = 1; step <= 8; step++) {
      await send("touchMove", from + ((to - from) * step) / 8);
      // A finger moves once per frame. Of two moves in one, Chromium guesses where the finger
      // goes next, and the page stays half a step further than it was dragged.
      await settle(page);
    }
    // Resting the finger before lifting it keeps the page from coasting on.
    await page.waitForTimeout(holdMs);
    await send("touchEnd");
    await settle(page);
  }

  test.each(["/", "/edge", "/scroll", "/keyboard"])(
    "%s hydrates and opens every menu without a warning",
    async (path) => {
      const html = await fetch(server.url + path).then((response) => response.text());
      expect(html).toContain('role="menu"');
      expect(html).not.toMatch(/<[^>]+\sstyle=/);

      const { page, problems } = await open(path);
      const countStyles = () => page.evaluate(() => document.querySelectorAll("style").length);
      const styles = await countStyles();
      // Next.js dev tools have a menu button too, outside <main>.
      const triggers = await page.locator("main [aria-haspopup=menu]").all();
      expect(triggers.length).toBeGreaterThan(0);
      for (const trigger of triggers) {
        await trigger.tap();
        await expect.poll(() => page.getByRole("menu").count()).toBe(1);
        await trigger.tap();
        await expect.poll(() => page.getByRole("menu").count()).toBe(0);
      }
      expect(await countStyles()).toBe(styles);
      expect(problems).toEqual([]);
      await page.context().close();
    },
  );

  test.each(["/button", "/button?theme=dark"])(
    "%s: a server component can draw a button as a link",
    async (path) => {
      const html = await fetch(server.url + path).then((response) => response.text());
      expect(html).toMatch(/<a [^>]*href="\/edge"/);
      expect(html).toMatch(
        /<a [^>]*class="button_root[^>]*href="\/scroll"|<a [^>]*href="\/scroll"[^>]*class="button_root/,
      );
      expect(html).not.toMatch(/<[^>]+\sstyle=/);
      expect(html.includes("data-tide-render")).toBe(mode === "dev");

      const { page, problems } = await open(path);
      const link = (name: string) => page.getByRole("link", { name, exact: true });
      for (const name of ["이동 중", "못 가는 곳"]) {
        expect(await link(name).getAttribute("aria-disabled")).toBe("true");
        // Playwright will not tap what is marked as disabled, but a finger can.
        await link(name).tap({ force: true });
        await link(name).focus();
        await page.keyboard.press("Enter");
      }
      await settle(page);
      expect(page.url()).toBe(server.url + path);

      await page.evaluate(() => Object.assign(window, { sameDocument: true }));
      await link("서버가 만든 링크").tap();
      await page.waitForURL("**/scroll");
      await page.goBack();
      await link("화면 끝으로").tap();
      await page.waitForURL("**/edge");
      expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
      expect(problems).toEqual([]);
      await page.context().close();
    },
  );

  test("a form that is being saved is not sent again", async () => {
    const { page, problems } = await open("/button");
    const save = page.getByRole("button", { name: "저장", exact: true });
    await save.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => save.getAttribute("aria-disabled")).toBe("true");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await save.tap({ force: true });
    expect(await save.evaluate((element) => element === document.activeElement)).toBe(true);
    // The link that is always pending is announced too, in other words.
    const announced = () => page.locator("[aria-live=polite] > *").allTextContents();
    await expect.poll(announced).toContain("처리 중");
    await page.getByRole("textbox", { name: "가게" }).tap();
    await page.keyboard.press("Enter");

    const saved = () => page.getByLabel("저장한 횟수").textContent();
    await expect.poll(saved, { timeout: 5000 }).toBe("1번");
    await expect.poll(() => save.getAttribute("aria-disabled")).toBe(null);
    // Long enough for a second one to finish, had it been let through.
    await page.waitForTimeout(1800);
    expect(await saved()).toBe("1번");
    expect(problems).toEqual([]);
    await page.context().close();
  });

  test("a tap leaves no hover color behind", async () => {
    const { page } = await open("/button");
    const button = page.getByRole("button", { name: "subtle neutral" });
    const color = () => button.evaluate((element) => getComputedStyle(element).backgroundColor);
    const before = await color();
    await button.tap();
    expect(await button.evaluate((element) => element.matches(":hover"))).toBe(true);
    await expect.poll(color).toBe(before);
    await page.context().close();
  });

  // Next.js decides which file of CSS comes first, and may change its mind in a later version.
  test.each(["/button", "/theme/server", "/theme/static"])(
    "%s: the reset leaves buttons alone, also when styles.css comes first",
    async (path) => {
      const { page } = await open(path);
      const look = () =>
        page
          .locator("[class*=button_root]")
          .first()
          .evaluate((element) => {
            const { backgroundColor, paddingInlineStart } = getComputedStyle(element);
            return { background: backgroundColor, padding: paddingInlineStart };
          });
      const before = await look();
      expect(before.padding).not.toBe("0px");
      expect(before.background).not.toBe("rgba(0, 0, 0, 0)");

      const layers = await page.evaluate(() => {
        const rules = [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]);
        const ofLibrary = (rule: CSSRule) =>
          rule instanceof CSSLayerBlockRule && rule.name === "tidebase";
        const ofApp = rules.filter((rule) => !ofLibrary(rule));
        const resets = ofApp.filter((rule) => rule instanceof CSSLayerBlockRule);
        for (const layer of resets) {
          const reset = "button { padding: 0; background: none; transition: none }";
          layer.insertRule(reset, layer.cssRules.length);
        }
        const style = document.createElement("style");
        style.textContent = [...rules.filter(ofLibrary), ...ofApp]
          .map((rule) => rule.cssText)
          .join("\n");
        for (const old of document.querySelectorAll("link[rel=stylesheet], style")) old.remove();
        document.head.append(style);
        return resets.length;
      });
      expect(layers).toBe(1);
      expect(await look()).toEqual(before);
      await page.context().close();
    },
  );

  test("menus at the edges stay on screen", async () => {
    const { page } = await open("/edge");
    for (const name of ["오른쪽 끝", "모서리"]) {
      await page.getByRole("button", { name }).tap();
      const menu = await box(page, "menu", name);
      const button = await box(page, "button", name);
      expect(menu.x).toBeGreaterThanOrEqual(7);
      expect(menu.x + menu.width).toBeLessThanOrEqual(383);
      expect(menu.y).toBeGreaterThanOrEqual(7);
      expect(menu.y + menu.height).toBeLessThanOrEqual(657);
      const apart = menu.y >= button.y + button.height || menu.y + menu.height <= button.y;
      expect(apart).toBe(true);
    }
    await page.context().close();
  });

  test("scrolling by touch keeps the menu open and attached; a tap outside closes it", async () => {
    const { page } = await open("/scroll");
    await page.getByRole("button", { name: "상자 안" }).tap();
    // Both are read in one go, because the page may still be scrolling.
    const measure = () =>
      page.evaluate(() => {
        const button = document.querySelector("main [aria-haspopup=menu]")!.getBoundingClientRect();
        const menu = document.querySelector("main [role=menu]")!.getBoundingClientRect();
        return { y: button.top, gap: menu.top - button.bottom };
      });
    const before = await measure();

    await drag(page, 340, 500, 460);
    const after = await measure();
    expect(after.y).toBeLessThan(before.y - 10);
    expect(Math.abs(after.gap - before.gap)).toBeLessThanOrEqual(1);

    await page.touchscreen.tap(340, 40);
    await expect.poll(() => page.getByRole("menu").count()).toBe(0);
    await page.context().close();
  });

  test.each([
    ["scrolled by 10px", 10, false],
    ["scrolled by 36px", 36, false],
    ["dragged by 10px", 10, true],
    ["dragged by 36px", 36, true],
  ])(
    "a tap hits the button it aims at while the trigger is partly hidden, %s",
    async (_name, hidden, byFinger) => {
      const { page } = await open("/edge");
      const trigger = page.getByRole("button", { name: "오른쪽 끝" });
      await page.evaluate(() => {
        const main = document.querySelector("main")!;
        const rows = document.createElement("div");
        main.querySelector("[aria-haspopup=menu]")!.parentElement!.after(rows);
        for (let row = 0; row < 30; row++) {
          const button = document.createElement("button");
          button.textContent = `Row ${row}`;
          button.style.cssText = "display: block; height: 44px";
          button.onclick = () => (main.dataset.pressed = `${main.dataset.pressed ?? ""}${row};`);
          rows.append(button);
        }
      });
      await trigger.tap();
      await expect.poll(() => page.getByRole("menu").count()).toBe(1);
      const distance = (await box(page, "button", "오른쪽 끝")).y + hidden;
      // The browser keeps the first 15px of a drag for telling it from a tap.
      if (byFinger) await drag(page, 340, 600, 600 - distance - 15, 200);
      else await page.evaluate((y) => window.scrollTo(0, y), distance);
      await settle(page);

      const read = () =>
        page.evaluate(() => ({
          trigger: document.querySelector("main [aria-haspopup=menu]")!.getBoundingClientRect().top,
          scroll: window.scrollY,
          pressed: document.querySelector("main")!.dataset.pressed,
        }));
      const before = await read();
      expect(before.trigger).toBeLessThan(0);
      expect(before.trigger).toBeGreaterThan(-44);
      expect(await page.getByRole("menu").count()).toBe(1);

      const row = await box(page, "button", "Row 6");
      await page.touchscreen.tap(row.x + 20, row.y + 4);
      await expect.poll(async () => (await read()).pressed).toBe("6;");
      expect((await read()).scroll).toBe(before.scroll);
      expect(await page.getByRole("menu").count()).toBe(0);
      await page.context().close();
    },
  );

  test("opening beside a text field leaves the field focused", async () => {
    const { page } = await open("/keyboard");
    const field = page.getByRole("textbox", { name: "금액" });
    await field.tap();
    await page.getByRole("button", { name: "단위" }).tap();
    await expect.poll(() => page.getByRole("menu").count()).toBe(1);
    const focused = () => field.evaluate((element) => element === document.activeElement);
    expect(await focused()).toBe(true);
    await page.getByRole("menuitem", { name: "달러" }).tap();
    await expect.poll(() => page.getByLabel("단위 결과").textContent()).toBe("달러");
    expect(await focused()).toBe(true);
    await page.context().close();
  });

  // Zooming in makes the visual viewport smaller than the layout viewport and moves
  // it. This does not stand in for the iOS keyboard: Safari then measures rects from
  // another corner. position.test.ts covers that with values read on iOS.
  test("the menu stays inside a visual viewport that is smaller and offset", async () => {
    const { page } = await open("/keyboard");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.6 });
    await page.evaluate(() =>
      document.querySelector<HTMLElement>("main [aria-haspopup=menu]")?.click(),
    );
    await drag(page, 100, 300, 100);

    const { menu, viewport } = await page.evaluate(() => {
      const rect = document.querySelector("main [role=menu]")!.getBoundingClientRect();
      const { offsetLeft, offsetTop, width, height } = window.visualViewport!;
      return {
        menu: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
        viewport: {
          left: offsetLeft,
          top: offsetTop,
          right: offsetLeft + width,
          bottom: offsetTop + height,
        },
      };
    });
    expect(viewport.right - viewport.left).toBeLessThan(300);
    expect(viewport.top).toBeGreaterThan(0);
    expect(menu.left).toBeGreaterThanOrEqual(viewport.left + 7);
    expect(menu.top).toBeGreaterThanOrEqual(viewport.top + 7);
    expect(menu.right).toBeLessThanOrEqual(viewport.right - 7);
    expect(menu.bottom).toBeLessThanOrEqual(viewport.bottom - 7);
    await page.context().close();
  });
}
