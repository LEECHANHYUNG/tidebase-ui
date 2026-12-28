import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

/** The narrowest screen that the design has to fit on. */
const NARROW = { width: 320, height: 568 };

export function checkDialogs(mode: "dev" | "start") {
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
  const countOpen = (page: Page) => page.locator("dialog:modal").count();
  const focused = (page: Page) =>
    page.evaluate(() => {
      const it = document.activeElement!;
      return it.getAttribute("aria-label") ?? it.getAttribute("name") ?? it.textContent;
    });

  test.each(["/dialog", "/dialog?theme=dark"])(
    "%s hydrates under a strict policy, and every dialog opens by touch and fits on the screen",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      const html = await response.text();
      expect(html).toContain("불러오는 중");
      expect(html).toContain('role="alertdialog"');
      expect(html).not.toMatch(/<[^>]+\sstyle=/);

      const { page, problems, close } = await open(path);
      for (const [name, last] of [
        ["가게 더하기", "더하기"],
        ["안내", "확인"],
      ] as const) {
        await button(page, name).first().tap();
        await expect.poll(() => countOpen(page), { message: name }).toBe(1);
        const box = (await page.locator("dialog:modal").boundingBox())!;
        expect(
          [box.x, box.y].every((it) => it >= 15),
          name,
        ).toBe(true);
        expect(box.x + box.width, name).toBeLessThanOrEqual(NARROW.width - 15);
        expect(box.y + box.height, name).toBeLessThanOrEqual(NARROW.height - 15);
        const end = page.locator("dialog:modal").getByRole("button", { name: last, exact: true });
        await end.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            end.evaluate((it) => {
              const { x, y, width, height } = it.getBoundingClientRect();
              return it.contains(document.elementFromPoint(x + width / 2, y + height / 2));
            }),
          )
          .toBe(true);
        await page.touchscreen.tap(4, 4);
        await expect.poll(() => countOpen(page), { message: name }).toBe(0);
      }
      expect(problems).toEqual([]);
      await close();
    },
  );

  test.each([
    ["a finger", true],
    ["the mouse", false],
  ])(
    "pressed often and fast with %s, the button that comes there is not pressed",
    async (_by, isPhone) => {
      const { page, problems, close } = await open("/dialog", isPhone);
      // All of the dialog is in sight, or the button would not be where it was the next time.
      await page.setViewportSize({ width: 500, height: 2400 });
      await button(page, "안내").click();
      await expect.poll(() => countOpen(page)).toBe(1);
      const end = page.locator("dialog:modal").getByRole("button", { name: "확인", exact: true });
      const box = (await end.boundingBox())!;
      // It could also close, and open again with the press after that.
      await page.evaluate(() => {
        document.body.dataset.closed = "0";
        const count = () => {
          document.body.dataset.closed = `${Number(document.body.dataset.closed) + 1}`;
        };
        document.addEventListener("close", count, { capture: true });
      });
      const closed = () => page.evaluate(() => document.body.dataset.closed);
      await page.keyboard.press("Escape");
      await expect.poll(() => countOpen(page)).toBe(0);
      // The browser says so only with the next picture, and that can take a while.
      await expect.poll(closed).toBe("1");
      // What opens it is now where that button will be.
      await button(page, "안내").evaluate((it, { x, y, width, height }) => {
        const place = { position: "fixed", left: x, top: y, width, height, minWidth: 0 };
        for (const [name, value] of Object.entries(place)) {
          it.style.setProperty(
            name.replace("W", "-w"),
            typeof value === "number" ? `${value}px` : value,
          );
        }
      }, box);
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      const press = async (times: number) => {
        // Nobody waits until the page has dealt with one press before the next one.
        await Promise.all(
          Array.from({ length: times }, (_, count) =>
            isPhone
              ? page.touchscreen.tap(x, y)
              : // A real mouse moves a little, and then every press is the first one.
                page.mouse.click(x + (count % 2) * 6, y),
          ),
        );
      };
      await press(5);
      await page.waitForTimeout(600);
      expect(await closed()).toBe("1");
      expect(await countOpen(page)).toBe(1);
      await press(1);
      await expect.poll(() => countOpen(page)).toBe(0);
      expect(problems).toEqual([]);
      await close();
    },
  );

  test("a scrollbar that takes room: the page stays as wide as it was", async () => {
    // Playwright hides them.
    const withBars = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
    try {
      const page = await withBars.newPage({ viewport: NARROW });
      await page.goto(`${server.url}/dialog`, { waitUntil: "networkidle" });
      const width = () => page.locator("main").evaluate((it) => it.getBoundingClientRect().width);
      const before = await width();
      expect(before).toBeLessThan(NARROW.width);
      for (let times = 0; times < 2; times++) {
        await button(page, "안내").click();
        await expect.poll(() => countOpen(page)).toBe(1);
        expect(await width()).toBe(before);
        await page.keyboard.press("Escape");
        await expect.poll(() => countOpen(page)).toBe(0);
        expect(await width()).toBe(before);
      }
    } finally {
      await withBars.close();
    }
  });

  test("one that starts open does so after the page has woken up, and the page waits behind", async () => {
    const { page, problems, close } = await open("/dialog?open");
    await expect.poll(() => countOpen(page)).toBe(1);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.keyboard.press("Escape");
    await expect.poll(() => countOpen(page)).toBe(0);
    // Nothing had focus before it, so the button that opens it gets it.
    await expect.poll(() => focused(page)).toBe("안내");
    expect(problems).toEqual([]);
    await close();
  });

  test("a row is deleted from its menu with the keyboard: focus goes back, or to the next row", async () => {
    const { page, problems, close } = await open("/dialog", false);
    const ask = async (name: string) => {
      await button(page, `${name} 더 보기`).focus();
      for (const key of ["Enter", "ArrowDown", "Enter"]) await page.keyboard.press(key);
      await expect.poll(() => countOpen(page)).toBe(1);
      await expect.poll(() => focused(page)).toBe("취소");
    };
    await ask("점심");
    await page.keyboard.press("Escape");
    await expect.poll(() => focused(page)).toBe("점심 더 보기");

    await ask("점심");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    // It is said where screen readers hear it: inside.
    const announced = page.locator("dialog:modal [aria-live=polite]");
    await expect.poll(() => announced.textContent()).toBe("처리 중");
    await expect.poll(() => countOpen(page), { timeout: 5000 }).toBe(0);
    await expect.poll(() => focused(page)).toBe("버스 더 보기");
    expect(await page.getByRole("listitem").count()).toBe(2);

    await ask("월세");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    const alert = page.locator("dialog:modal").getByRole("alert");
    await expect
      .poll(() => alert.textContent(), { timeout: 5000 })
      .toBe("이번 달 월세는 지울 수 없어요.");
    expect(await countOpen(page)).toBe(1);
    await page.keyboard.press("Escape");
    await expect.poll(() => focused(page)).toBe("월세 더 보기");
    expect(problems).toEqual([]);
    await close();
  });

  test("a form stays open with what the server says, and closes once it is saved", async () => {
    const { page, problems, close } = await open("/dialog");
    await button(page, "가게 더하기").tap();
    await expect.poll(() => focused(page)).toBe("shop");
    await page.keyboard.type("없는 가게");
    await page.keyboard.press("Enter");
    const dialog = page.locator("dialog:modal");
    await expect.poll(() => dialog.textContent(), { timeout: 5000 }).toContain("없는 가게예요.");
    expect(await countOpen(page)).toBe(1);
    await page.getByRole("textbox", { name: "가게" }).fill("새벽김밥");
    await page.keyboard.press("Enter");
    await expect
      .poll(() => page.getByLabel("더한 가게").textContent(), { timeout: 5000 })
      .toBe("새벽김밥");
    await expect.poll(() => countOpen(page)).toBe(0);
    await expect.poll(() => focused(page)).toBe("가게 더하기");
    expect(problems).toEqual([]);
    await close();
  });

  test("a link inside goes to a page that scrolls, and back again", async () => {
    const { page, problems, close } = await open("/dialog");
    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await button(page, "안내").tap();
    await expect.poll(() => countOpen(page)).toBe(1);
    await page.getByRole("link", { name: "지난 내역으로" }).tap();
    await page.waitForURL("**/list");
    await expect.poll(() => countOpen(page)).toBe(0);
    const overflow = () => page.evaluate(() => getComputedStyle(document.body).overflowY);
    await expect.poll(overflow).toBe("visible");
    await page.goBack();
    await button(page, "안내").tap();
    await expect.poll(() => countOpen(page)).toBe(1);
    await page.keyboard.press("Escape");
    await expect.poll(overflow).toBe("visible");
    expect(await page.evaluate(() => "sameDocument" in window)).toBe(true);
    expect(problems).toEqual([]);
    await close();
  });
}
