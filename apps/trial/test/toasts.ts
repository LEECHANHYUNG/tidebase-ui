import { type Browser, chromium, type Page, webkit } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

export function checkToasts(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  async function open(path: string, width = 390) {
    const context = await browser.newContext({
      viewport: { width, height: 664 },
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
    return { page, problems, close: () => context.close() };
  }
  const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
  const toast = (page: Page) => page.getByRole("region", { name: "알림", exact: true });
  const isShown = (page: Page) => toast(page).isVisible();
  /** Shows on the screen, and has stopped to slide in. */
  const settle = async (page: Page) => {
    await expect.poll(() => isShown(page)).toBe(true);
    await toast(page).evaluate((it) =>
      Promise.all(it.getAnimations({ subtree: true }).map((animation) => animation.finished)),
    );
  };
  /** How far it is above the tabs, or above the end of the screen without them. */
  const gap = (page: Page) =>
    page.evaluate(() => {
      const bar = document.querySelector("nav[aria-label='주요 화면'] > ul");
      const end = bar ? bar.getBoundingClientRect().top : window.innerHeight;
      const it = document.querySelector("section[popover]")!.getBoundingClientRect();
      return Math.round(end - it.bottom);
    });

  test.each(["/toast", "/toast?theme=dark"])(
    "%s hydrates under a strict policy without a warning, and a toast fits above the tabs",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      const html = (await response.text()).replace(/<script.*?<\/script>/gs, "");
      expect(html).not.toMatch(/<[^>]+\sstyle=/);

      const { page, problems, close } = await open(path, 320);
      const countStyles = () => page.evaluate(() => document.querySelectorAll("style").length);
      const styles = await countStyles();
      await button(page, "새벽김밥 지우기").tap();
      await expect.poll(() => isShown(page)).toBe(true);
      await expect.poll(() => gap(page)).toBe(8);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      const red = await toast(page).evaluate((it) => {
        // Browsers write the same color in many ways. A canvas makes numbers of all of them.
        const context = document.createElement("canvas").getContext("2d")!;
        context.fillStyle = getComputedStyle(it.firstElementChild!).backgroundColor;
        context.fillRect(0, 0, 1, 1);
        return context.getImageData(0, 0, 1, 1).data[0];
      });
      if (path.includes("dark")) expect(red).toBeLessThan(80);
      else expect(red).toBeGreaterThan(200);
      expect(await countStyles()).toBe(styles);
      expect(problems).toEqual([]);
      await close();
    },
  );

  test("a tap on its button undoes it once, and the field keeps focus", async () => {
    const { page, problems, close } = await open("/toast");
    await button(page, "새벽김밥 지우기").tap();
    await page.getByLabel("메모").tap();
    await button(page, "되돌리기").tap();
    await expect.poll(() => isShown(page)).toBe(false);
    expect(await page.getByRole("listitem").filter({ hasText: "지우기" }).count()).toBe(3);
    expect(await page.getByLabel("메모").evaluate((it) => it === document.activeElement)).toBe(
      true,
    );
    expect(problems).toEqual([]);
    await close();
  });

  test("a finger that rests on it stops its time, and lifting it presses nothing", async () => {
    const { page, close } = await open("/toast");
    await page.clock.install();
    await button(page, "저장").tap();
    await expect.poll(() => isShown(page)).toBe(true);
    const { x, y, width, height } = (await toast(page).boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const at = { x: x + width / 3, y: y + height / 2 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    await page.clock.runFor(60_000);
    expect(await isShown(page)).toBe(true);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.clock.runFor(1000);
    expect(await isShown(page)).toBe(true);
    await page.clock.runFor(5000);
    expect(await isShown(page)).toBe(false);
    await close();
  });

  /** Real touches, at the place where the button for undoing shows. */
  async function openWithTouch() {
    const { page, close } = await open("/toast?tabs=no");
    await button(page, "새벽김밥 지우기").tap();
    await settle(page);
    const { x, y, width, height } = (await button(page, "되돌리기").boundingBox())!;
    await button(page, "되돌리기").tap();
    await expect.poll(() => isShown(page)).toBe(false);
    await page.waitForTimeout(600);
    const at = { x: x + width / 2, y: y + height / 2 };
    const cdp = await page.context().newCDPSession(page);
    const down = () =>
      cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    const up = () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    /** Puts a button of the page right behind it. */
    const putBehind = (name: string) =>
      button(page, name).evaluate((it, { x, y }) => {
        it.style.cssText = `position: fixed; left: ${x - 60}px; top: ${y - 30}px; width: 120px; height: 60px`;
      }, at);
    const rows = () => page.getByRole("listitem").filter({ hasText: "지우기" }).count();
    return { page, close, down, up, putBehind, rows };
  }

  test.each([60, 200])(
    "two taps, %i ms apart, neither undo what they delete nor delete what they bring back",
    async (ms) => {
      const { page, close, down, up, putBehind, rows } = await openWithTouch();
      const tapTwice = async () => {
        for (const _ of [1, 2]) {
          await down();
          await up();
          await page.waitForTimeout(ms);
        }
      };
      await putBehind("새벽김밥 지우기");
      await tapTwice();
      expect([await rows(), await isShown(page)]).toEqual([2, true]);
      await page.waitForTimeout(600);
      await putBehind("모퉁이책방 지우기");
      await tapTwice();
      expect([await rows(), await isShown(page)]).toEqual([3, false]);
      await close();
    },
  );

  // Safari closes it when the finger comes down, Chromium when it is lifted.
  test.each([
    ["Chromium", chromium],
    ["Safari", webkit],
  ])(
    "two taps on its button leave a dialog open that a tap outside closes, in %s",
    async (_, type) => {
      const other = await type.launch();
      try {
        const page = await other.newPage({
          viewport: { width: 390, height: 664 },
          hasTouch: true,
          isMobile: true,
        });
        await page.goto(`${server.url}/toast?tabs=no`, { waitUntil: "networkidle" });
        const dialog = page.getByRole("dialog");
        await page.evaluate(() =>
          document.querySelector("dialog")!.setAttribute("closedby", "any"),
        );
        await button(page, "대화상자 열기").tap();
        // Out of the way, so that only its backdrop is behind the toast.
        await dialog.evaluate((it) => {
          it.style.cssText = "margin: 0; top: 0; bottom: auto; max-height: 300px; overflow: auto";
        });
        await button(page, "대화상자에서 지우기").tap();
        await settle(page);
        const { x, y, width, height } = (await button(page, "되돌리기").boundingBox())!;
        const tap = () => page.touchscreen.tap(x + width / 2, y + height / 2);
        await tap();
        await page.waitForTimeout(120);
        await tap();
        await page.waitForTimeout(200);
        expect([await isShown(page), await dialog.isVisible()]).toEqual([false, true]);
        await page.waitForTimeout(600);
        await tap();
        await expect.poll(() => dialog.isVisible()).toBe(false);
      } finally {
        await other.close();
      }
    },
  );

  test("a finger on its button while the next one comes undoes neither, and that one goes away", async () => {
    const { page, close, down, up, rows } = await openWithTouch();
    await page.clock.install();
    await button(page, "새벽김밥 지우기").tap();
    await expect.poll(() => isShown(page)).toBe(true);
    await page.clock.runFor(1000);
    await down();
    await button(page, "모퉁이 식당 지우기").evaluate((it: HTMLElement) => it.click());
    await expect.poll(() => toast(page).textContent()).toContain("모퉁이 식당");
    await page.clock.runFor(40);
    await up();
    await page.clock.runFor(1000);
    expect([await rows(), await isShown(page)]).toEqual([1, true]);
    await page.clock.runFor(10_000);
    expect(await isShown(page)).toBe(false);
    await close();
  });

  test("it stays the same one from page to page, also while the next one loads", async () => {
    const { page, problems, close } = await open("/toast");
    await button(page, "새벽김밥 지우기").tap();
    await settle(page);
    await toast(page).evaluate((it) => {
      const seen = { slides: 0, gone: 0 };
      Object.assign(window, { seen, first: it });
      it.addEventListener("animationstart", () => seen.slides++);
      new MutationObserver(() => {
        if (!it.isConnected) seen.gone++;
      }).observe(document, { childList: true, subtree: true });
    });
    await page.getByRole("link", { name: "느린 화면" }).tap();
    await expect.poll(() => page.getByText("불러오는 중").isVisible()).toBe(true);
    expect([await isShown(page), await gap(page)]).toEqual([true, 8]);
    await expect
      .poll(() => page.getByRole("heading", { name: "느린 화면" }).count(), { timeout: 5000 })
      .toBe(1);
    const seen = await page.evaluate(() => {
      const { seen, first } = window as unknown as { seen: object; first: Element };
      return { ...seen, isSame: document.querySelector("section[popover]") === first };
    });
    expect(seen).toEqual({ slides: 0, gone: 0, isSame: true });
    expect(problems).toEqual([]);
    await close();
  });

  test("it is there again after a page outside of its layout, without sliding in", async () => {
    const { page, problems, close } = await open("/toast");
    await button(page, "새벽김밥 지우기").tap();
    await expect.poll(() => isShown(page)).toBe(true);
    await page.getByRole("link", { name: "다른 묶음" }).tap();
    await page.waitForURL("**/tabs");
    await expect.poll(() => page.locator("section[popover]").count()).toBe(0);
    await page.evaluate(() => {
      document.addEventListener("animationstart", (event) => {
        if ((event.target as Element).closest("section[popover]"))
          document.body.dataset.slid = "yes";
      });
    });
    await page.goBack();
    await expect.poll(() => isShown(page)).toBe(true);
    expect(await page.locator("section[popover]").count()).toBe(1);
    expect(await page.evaluate(() => document.body.dataset.slid)).toBeUndefined();
    expect(problems).toEqual([]);
    await close();
  });

  test("over a modal dialog it can be tapped, and saving that closes it is read once", async () => {
    const { page, problems, close } = await open("/toast");
    await button(page, "대화상자 열기").tap();
    await button(page, "대화상자에서 지우기").tap();
    await expect.poll(() => gap(page)).toBe(8);
    await button(page, "되돌리기").tap();
    await expect.poll(() => isShown(page)).toBe(false);
    expect(await page.getByRole("dialog").isVisible()).toBe(true);

    await page.evaluate(() => {
      const said: string[] = [];
      Object.assign(window, { said });
      new MutationObserver((records) => {
        for (const { target, addedNodes } of records) {
          const announcer = (target as Element).closest?.("[data-tide-announcer]");
          for (const it of addedNodes) {
            if (announcer && it.textContent?.includes("저장했어요")) {
              said.push(announcer.closest("dialog") ? "in the dialog" : "on the page");
            }
          }
        }
      }).observe(document.body, { childList: true, subtree: true });
    });
    await button(page, "저장하고 닫기").tap();
    await expect.poll(() => isShown(page)).toBe(true);
    const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said);
    await expect.poll(said).toEqual(["on the page"]);
    expect(problems).toEqual([]);
    await close();
  });

  // Chromium pretends that the screen has a home bar. Whether an iPhone says the same is in
  // docs/manual-checks.md.
  test("it stays clear of a home bar and a notch, with tabs and without", async () => {
    for (const [path, wanted] of [
      ["/toast", 8],
      ["/toast?tabs=no", 34],
    ] as const) {
      const { page, close } = await open(path);
      const cdp = await page.context().newCDPSession(page);
      const insets = { bottom: 34, bottomMax: 34, left: 47, leftMax: 47, right: 47, rightMax: 47 };
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
      await button(page, "저장").tap();
      await expect.poll(() => isShown(page)).toBe(true);
      await expect.poll(() => gap(page)).toBe(wanted);
      const { x, width } = (await toast(page).boundingBox())!;
      expect([x, x + width]).toEqual([47, 390 - 47]);
      await close();
    }
  });

  test("on paper there is none", async () => {
    const { page, close } = await open("/toast");
    await button(page, "저장").tap();
    await expect.poll(() => isShown(page)).toBe(true);
    await page.emulateMedia({ media: "print" });
    expect(await isShown(page)).toBe(false);
    await close();
  });
}
