import { type Browser, chromium } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { startNext } from "./server";

export function checkStatuses(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browser: Browser;

  beforeAll(async () => {
    [server, browser] = await Promise.all([startNext(mode), chromium.launch()]);
  });
  afterAll(async () => {
    await browser?.close();
    await server?.stop();
  });

  test.each(["/status", "/status?theme=dark"])(
    "%s: only what appears later is told, and closing it keeps the place",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      const html = await response.text();
      expect(html).not.toMatch(/<[^>]+\sstyle=/);
      expect(html).not.toContain('role="alert"');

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

      // The dev tools and the router of Next.js have regions of their own.
      const alerts = () => page.locator('main [role="alert"]').allTextContents();
      const said = () => page.locator("[data-tide-announcer]").allTextContents();
      // One was there from the start, and one arrived after the rest of the HTML.
      await page.getByText("늦게 도착한 배너예요.").waitFor();
      await page.waitForTimeout(300);
      expect(await alerts()).toEqual([]);
      expect((await said()).join("")).toBe("");

      const fail = page.getByRole("button", { name: "실패하기" });
      await fail.focus();
      await page.keyboard.press("Enter");
      await expect.poll(alerts).toEqual(["중요 저장하지 못했어요."]);
      expect(await fail.evaluate((it) => it === document.activeElement)).toBe(true);
      const banner = page.locator("form > div").first();
      await banner.getByRole("button", { name: "닫기" }).focus();
      await page.keyboard.press("Enter");
      await expect.poll(alerts).toEqual([]);
      const focused = () => page.evaluate(() => document.activeElement?.localName);
      expect(["body", "input", "button"]).not.toContain(await focused());

      await page.getByRole("button", { name: "성공하기" }).tap();
      await expect.poll(said).toEqual(["성공 저장했어요."]);
      await banner.getByRole("button", { name: "닫기" }).tap();
      await expect.poll(() => page.getByText("저장했어요.").count()).toBe(0);
      expect(await page.getByLabel("보낸 횟수").textContent()).toBe("0번");

      await page.getByRole("button", { name: "다시 불러오기" }).tap();
      await expect.poll(said).toEqual(["불러오는 중"]);
      await page.getByText("새벽김밥").waitFor();
      await expect.poll(said).toEqual([""]);
      expect(problems).toEqual([]);
      await context.close();
    },
  );

  test("what opens later is told once, and the arrows change nothing after a banner closes", async () => {
    const context = await browser.newContext({ viewport: { width: 320, height: 664 } });
    const page = await context.newPage();
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(error.message));
    await page.goto(`${server.url}/status`, { waitUntil: "networkidle" });
    const said = (where: string) =>
      page.locator(`${where} > [data-tide-announcer]`).allTextContents();

    await page.getByText("접힌 곳의 새 소식이에요.").waitFor({ state: "attached" });
    await page.waitForTimeout(300);
    expect((await said("body")).join("")).toBe("");
    await page.getByText("접힌 안내").click();
    await expect.poll(() => said("body")).toEqual(["성공 접힌 곳의 새 소식이에요."]);

    await page.getByRole("button", { name: "대화상자 열기" }).click();
    await expect
      .poll(async () => (await said("dialog")).join())
      .toBe("영수증 불러오는 중성공 영수증을 받았어요.");
    await page.getByRole("button", { name: "대화상자 닫기" }).click();

    const banner = page.locator("form > div", { hasText: "종류를 확인해 주세요." });
    await banner.getByRole("button", { name: "닫기" }).focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => banner.count()).toBe(0);
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(100);
    const kind = page.getByRole("radiogroup", { name: "종류" });
    expect(await kind.locator("select").inputValue()).toBe("in");
    expect(await page.evaluate(() => document.activeElement?.localName)).toBe("p");
    expect(problems).toEqual([]);
    await context.close();
  });

  test("the bars have the right length without any script", async () => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`${server.url}/status`);
    const shares = await page.locator('[role="meter"], [role="progressbar"]').evaluateAll((bars) =>
      bars.map((bar) => {
        const widths = [...bar.querySelectorAll("rect")].map(
          (it) => it.getBoundingClientRect().width,
        );
        return Math.max(...widths) / bar.getBoundingClientRect().width;
      }),
    );
    const expected = [0.79, 1, 1, 0.4, 0.4];
    expect(shares).toHaveLength(expected.length);
    for (const [index, share] of expected.entries()) expect(shares[index]).toBeCloseTo(share, 1);
    await context.close();
  });

  // What the browser hands to a screen reader, and not only what is written in the HTML. This
  // way of asking leaves out `aria-valuetext`.
  test("the browser knows the role, the name and the value of every bar", async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${server.url}/status`, { waitUntil: "networkidle" });
    const cdp = await context.newCDPSession(page);
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const bars = nodes
      .filter((it) => !it.ignored && ["meter", "progressbar"].includes(it.role?.value))
      .map((it) => [it.role?.value, it.name?.value, it.value?.value]);
    expect(bars).toEqual([
      ["meter", "쓴 돈", 79],
      ["meter", "넘긴 예산", 100],
      ["meter", "0원 예산", 100],
      ["progressbar", "올린 영수증", 40],
      ["progressbar", "내역 가져오기", undefined],
    ]);
    // Neither the label nor the value a second time, as a text of its own.
    const texts = nodes.filter((it) => !it.ignored && it.role?.value === "StaticText");
    const names = texts.map((it) => it.name?.value);
    expect(names).toContain("이번 달 예산");
    for (const text of ["쓴 돈", "79%", "넘긴 예산", "120%"]) expect(names).not.toContain(text);
    await context.close();
  });
}
