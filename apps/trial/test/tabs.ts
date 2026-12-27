import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

export function checkTabs(mode: "dev" | "start") {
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
    return { page, problems };
  }
  const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
  const viewOf = (page: Page) => new URL(page.url()).searchParams.get("view");
  const isChosen = (page: Page, name: string) => tab(page, name).getAttribute("aria-selected");
  /** Where the bar, its links and the end of the page are, scrolled all the way down. */
  const measure = (page: Page) =>
    page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      // A phone rounds to its own pixels, and not to those of CSS.
      const boxOf = (it: Element) => {
        const { left, right, top, bottom } = it.getBoundingClientRect();
        return Object.fromEntries(
          Object.entries({ left, right, top, bottom }).map(([side, at]) => [side, Math.round(at)]),
        ) as Record<"left" | "right" | "top" | "bottom", number>;
      };
      const nav = document.querySelector("nav[aria-label='주요 화면']")!;
      const [bar, last] = [boxOf(nav.firstElementChild!), boxOf(document.querySelector("main")!)];
      return {
        nav: boxOf(nav).bottom,
        left: bar.left,
        right: bar.right,
        top: bar.top,
        bottom: bar.bottom,
        lowestLink: Math.max(...[...nav.querySelectorAll("a")].map((it) => boxOf(it).bottom)),
        end: last.bottom,
      };
    });

  test.each(["/tabs", "/tabs?theme=dark"])(
    "%s hydrates under a strict policy without a warning, and fits",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      // Next.js writes what it hands on to the browser into scripts, also what does not show.
      const html = (await response.text()).replace(/<script.*?<\/script>/gs, "");
      expect(html).not.toMatch(/<[^>]+\sstyle=/);
      expect(html).toContain("월별 지출");
      expect(html).not.toContain("연도별 지출");

      const { page, problems } = await open(path, 320);
      const countStyles = () => page.evaluate(() => document.querySelectorAll("style").length);
      const styles = await countStyles();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
      await tab(page, "10월").tap();
      await expect.poll(() => page.getByText("10월에 쓴 돈").isVisible()).toBe(true);
      expect(await countStyles()).toBe(styles);
      expect(problems).toEqual([]);
      await page.context().close();
    },
  );

  test("a tab with an address goes along with it: by touch, with keys, and on the way back", async () => {
    const { page, problems } = await open("/tabs");
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await tab(page, "연도별").tap();
    await expect.poll(() => viewOf(page)).toBe("year");
    await expect.poll(() => page.getByText("연도별 지출").isVisible()).toBe(true);

    await tab(page, "연도별").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => viewOf(page)).toBe("category");
    await expect.poll(() => isChosen(page, "분류별")).toBe("true");
    expect(await tab(page, "분류별").evaluate((it) => it === document.activeElement)).toBe(true);

    await page.goBack();
    await expect.poll(() => isChosen(page, "연도별")).toBe("true");
    expect(viewOf(page)).toBe("year");
    expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
    expect(problems).toEqual([]);
    await page.context().close();
  });

  test.each(["/tabs/slow", "/tabs/bare"])(
    "%s: until the server has the next content, the last one and focus stay",
    async (path) => {
      const { page, problems } = await open(path);
      await expect.poll(() => page.getByText("월별 지출").isVisible()).toBe(true);
      await page.evaluate(() => {
        const seen: string[] = [];
        const look = () => {
          const it = document.activeElement;
          const focused = it?.role === "tab" ? it.textContent : it?.localName;
          const text = document.querySelector("[role=tabpanel]:not([hidden])")?.textContent;
          const now = `${focused}: ${text || document.querySelector("p")?.textContent || "nothing"}`;
          if (seen.at(-1) !== now) seen.push(now);
          requestAnimationFrame(look);
        };
        Object.assign(window, { seen });
        document.querySelector<HTMLElement>("[role=tab]")!.focus();
        look();
      });
      await page.keyboard.press("ArrowRight");
      await expect
        .poll(() => page.getByText("연도별 지출").isVisible(), { timeout: 5000 })
        .toBe(true);
      // The page can have changed right now, before the frame in which `look` writes it down.
      const seen = await page.evaluate(async () => {
        for (let frame = 0; frame < 2; frame++) await new Promise(requestAnimationFrame);
        return (window as unknown as { seen: string[] }).seen;
      });
      expect(seen).toEqual(["월별: 월별 지출", "연도별: 월별 지출", "연도별: 연도별 지출"]);
      expect([await isChosen(page, "연도별"), viewOf(page)]).toEqual(["true", "year"]);
      expect(problems).toEqual([]);
      await page.context().close();
    },
  );

  test("going back before the server has answered opens the tab that has focus", async () => {
    const { page, problems } = await open("/tabs");
    await page.route(/[?&]_rsc=/, async (route) => {
      await new Promise((done) => setTimeout(done, 200));
      await route.continue();
    });
    await tab(page, "월별").focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(120);
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(1000);
    expect(await tab(page, "월별").evaluate((it) => it === document.activeElement)).toBe(true);
    expect([await isChosen(page, "월별"), viewOf(page)]).toEqual(["true", "month"]);
    expect(await page.getByText("월별 지출").isVisible()).toBe(true);
    // It did not get stuck: the same tab can be chosen again.
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => viewOf(page)).toBe("year");
    await expect.poll(() => isChosen(page, "연도별")).toBe("true");
    expect(problems).toEqual([]);
    await page.context().close();
  });

  test("moving focus along the bar at the bottom does not scroll the page", async () => {
    const { page } = await open("/tabs");
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const seen: [string | null | undefined, number][] = [];
    for (let times = 0; times < 3; times++) {
      await page.keyboard.press("Shift+Tab");
      await page.waitForTimeout(100);
      seen.push(
        await page.evaluate(() => [document.activeElement?.textContent, window.scrollY] as const),
      );
    }
    expect(seen).toEqual([
      ["고르기", 0],
      ["탭", 0],
      ["목록", 0],
    ]);
    await page.context().close();
  });

  test("a touch on a tab that is partly on the screen chooses it, and one beside it moves nothing", async () => {
    const { page } = await open("/tabs");
    const months = page.getByRole("tablist", { name: "달" });
    const look = () =>
      months.evaluate((it) => ({
        row: Math.round(it.parentElement!.scrollLeft),
        page: Math.round(window.scrollY),
        chosen: it.querySelector("[aria-selected=true]")?.textContent,
      }));
    /** Scrolls the row until only `part` pixels of the tab are inside at the end. */
    const cutOff = (name: string, part: number) =>
      tab(page, name).evaluate((it, part) => {
        const row = it.closest("[role=tablist]")!.parentElement!;
        row.scrollLeft +=
          it.getBoundingClientRect().left + part - row.getBoundingClientRect().right;
        const { left, top, height } = it.getBoundingClientRect();
        return { left, top, height };
      }, part);

    // September is chosen, and far away from there.
    await months.evaluate((it) => {
      it.parentElement!.scrollLeft = 0;
    });
    const first = await tab(page, "1월").boundingBox();
    const before = await look();
    expect(before).toMatchObject({ row: 0, chosen: "9월" });
    await page.touchscreen.tap(first!.x + 0.5, first!.y + 0.5);
    await page.waitForTimeout(100);
    // The browser can take a finger beside the corner for one on the tab.
    const after = await look();
    expect([after.row, after.page]).toEqual([before.row, before.page]);
    expect(["9월", "1월"]).toContain(after.chosen);

    const { left, top, height } = await cutOff("6월", 20);
    await page.touchscreen.tap(left + 10, top + height / 2);
    await expect.poll(async () => (await look()).chosen).toBe("6월");
  });

  test("on paper the bar at the bottom covers nothing", async () => {
    const { page } = await open("/tabs");
    await page.emulateMedia({ media: "print" });
    const [end, bar] = await page.evaluate(() =>
      ["main", "nav[aria-label='주요 화면']"].map((it) =>
        document.querySelector(it)!.getBoundingClientRect(),
      ),
    );
    expect(bar!.top).toBeGreaterThanOrEqual(end!.bottom);
    await page.context().close();
  });

  test("Ctrl opens it in another tab of the browser, and this page stays as it is", async () => {
    const { page } = await open("/tabs");
    const opened = page.context().waitForEvent("page");
    await tab(page, "연도별").click({ modifiers: ["ControlOrMeta"] });
    const other = await opened;
    await other.waitForLoadState();
    expect(viewOf(other)).toBe("year");
    expect(await isChosen(other, "연도별")).toBe("true");
    expect([viewOf(page), await isChosen(page, "월별")]).toEqual([null, "true"]);
    await page.context().close();
  });

  test("what was typed in a tab stays while another one shows", async () => {
    const { page } = await open("/tabs");
    await page.getByLabel("가게 이름").fill("새벽김밥");
    await tab(page, "꼬리표").tap();
    await expect.poll(() => page.getByLabel("꼬리표 이름").isVisible()).toBe(true);
    expect(await page.getByLabel("가게 이름").isVisible()).toBe(false);
    await tab(page, "가게").tap();
    await expect.poll(() => page.getByLabel("가게 이름").inputValue()).toBe("새벽김밥");
    await page.context().close();
  });

  test("the tabs at the bottom open another screen without loading the page again", async () => {
    const { page, problems } = await open("/tabs");
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    const main = page.getByRole("navigation", { name: "주요 화면" });
    expect(await main.locator("[aria-current=page]").allTextContents()).toEqual(["탭"]);
    await main.getByRole("link", { name: "목록" }).tap();
    await page.waitForURL("**/list");
    expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
    expect(problems).toEqual([]);
    await page.context().close();
  });

  // Chromium pretends that the screen has a home bar. Whether an iPhone says the same is in
  // docs/manual-checks.md.
  test("they stay clear of a home bar and a notch, and of the end of the page", async () => {
    const { page } = await open("/tabs");
    const plain = await measure(page);
    expect({ nav: plain.nav, bottom: plain.bottom }).toEqual({ nav: 664, bottom: 648 });
    expect(plain.end).toBeLessThanOrEqual(plain.top);

    const cdp = await page.context().newCDPSession(page);
    const insets = { bottom: 34, bottomMax: 34, left: 47, leftMax: 47, right: 47, rightMax: 47 };
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
    await expect.poll(async () => (await measure(page)).bottom).toBe(664 - 34);
    const inset = await measure(page);
    expect(inset.nav).toBe(664);
    expect(inset.lowestLink).toBeLessThan(664 - 34);
    expect([inset.left, inset.right]).toEqual([47, 390 - 47]);
    expect(inset.end).toBeLessThanOrEqual(inset.top);
    await page.context().close();
  });
}
