import type { BrowserContextOptions, Page } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";
import { type Browsers, closeBrowsers, startBrowsers } from "./browsers";
import { startNext } from "./server";

export function checkAmounts(mode: "dev" | "start") {
  let server: Awaited<ReturnType<typeof startNext>>;
  let browsers: Browsers;

  beforeAll(async () => {
    server = await startNext(mode);
    browsers = await startBrowsers(server.url);
  });
  afterAll(async () => {
    await closeBrowsers(browsers);
    await server?.stop();
  });

  async function visit(options: BrowserContextOptions = {}, name: keyof Browsers = "Chromium") {
    const context = await browsers[name].newContext({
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

  const amount = (page: Page) => page.getByRole("textbox", { name: "금액", exact: true });
  const trip = (page: Page) => page.getByRole("textbox", { name: "여행에서 쓴 돈" });
  const save = (page: Page) => page.getByRole("button", { name: "저장", exact: true });
  const said = (page: Page, name: string) => page.getByLabel(name, { exact: true }).textContent();
  const isReady = (page: Page) =>
    amount(page).evaluate((it) => Object.keys(it).some((key) => key.startsWith("__react")));

  test.each(["/amount", "/amount?theme=dark"])(
    "%s hydrates under a strict policy without a warning",
    async (path) => {
      const response = await fetch(server.url + path);
      expect(response.headers.get("content-security-policy")).toContain("'strict-dynamic'");
      const html = await response.text();
      expect(html).not.toMatch(/<[^>]+\sstyle=/);
      expect(html).toContain('value="12,345,678"');

      const { context, page, problems } = await visit({ hasTouch: true, isMobile: true });
      await page.goto(server.url + path, { waitUntil: "networkidle" });
      await save(page).tap();
      await expect.poll(() => page.getByText("금액을 적어 주세요.").count()).toBe(1);
      expect(await amount(page).evaluate((it) => it === document.activeElement)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      expect(problems).toEqual([]);
      await context.close();
    },
  );

  // The server only knows what Node knows. What the browser prefers must not change the page.
  const everywhere: [keyof Browsers, string][] = [
    ["Chromium", "de-DE"],
    ["Chromium", "ar-EG"],
    ["Firefox", "fr-FR"],
    ["Safari", "fr-FR"],
  ];
  test.each(everywhere)(
    "in %s, a browser in another language shows the same amounts",
    async (name, locale) => {
      const { context, page, problems } = await visit({ locale }, name);
      await page.goto(`${server.url}/amount`, { waitUntil: "networkidle" });
      await expect.poll(() => isReady(page)).toBe(true);
      expect(await page.evaluate(() => navigator.language)).toBe(locale);
      // Or else the browser would write amounts as here, and nothing was tested.
      expect(await page.evaluate(() => (12345678.5).toLocaleString())).not.toBe("12,345,678.5");
      expect(await page.getByLabel("좁은 카드").inputValue()).toBe("12,345,678");
      expect(await trip(page).inputValue()).toBe("12.50");
      await amount(page).click();
      await page.keyboard.type("1234567");
      expect(await amount(page).inputValue()).toBe("1,234,567");
      // React says so when the page of the server was another one.
      expect(problems).toEqual([]);
      await context.close();
    },
  );

  test("a server action gets plain digits, and the amount stays when it says no", async () => {
    const { context, page, problems } = await visit();
    await page.goto(`${server.url}/amount`, { waitUntil: "networkidle" });
    await amount(page).click();
    await page.keyboard.type("50");
    await page.keyboard.press("Enter");
    await expect.poll(() => page.getByText("100원부터 적을 수 있어요.").count()).toBe(1);
    await page.keyboard.type("00000");
    expect(await amount(page).inputValue()).toBe("5,000,000");
    await page.keyboard.press("Enter");
    await expect.poll(() => said(page, "받은 답"), { timeout: 5000 }).toBe("1번");
    expect(await said(page, "보낸 값")).toBe("5000000 / 12.5");
    expect(await page.getByText("남은 예산보다 많아요.").count()).toBe(1);
    expect(await amount(page).inputValue()).toBe("5,000,000");

    // What came back is sent again as it is, and then with one digit less.
    await save(page).click();
    await expect.poll(() => said(page, "받은 답"), { timeout: 5000 }).toBe("2번");
    expect(await said(page, "보낸 값")).toBe("5000000 / 12.5");
    await amount(page).focus();
    await amount(page).evaluate((it: HTMLInputElement) => it.setSelectionRange(9, 9));
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Enter");
    await expect.poll(() => said(page, "받은 답"), { timeout: 5000 }).toBe("3번");
    expect(await said(page, "보낸 값")).toBe("500000 / 12.5");
    expect(await amount(page).inputValue()).toBe("");
    expect(problems).toEqual([]);
    await context.close();
  });

  // People read these numbers on a phone. After an action React resets the form, and browsers
  // then put new text into an <output>.
  test.each(["Firefox", "Safari"] as const)(
    "in %s, the page shows every answer of the server",
    async (name) => {
      const { context, page, problems } = await visit({}, name);
      await page.goto(`${server.url}/amount`, { waitUntil: "networkidle" });
      for (const [count, digits] of ["500", "600", "700"].entries()) {
        await amount(page).fill(digits);
        await save(page).click();
        await expect.poll(() => said(page, "보낸 값"), { timeout: 5000 }).toBe(`${digits} / 12.5`);
        await expect.poll(() => said(page, "받은 답")).toBe(`${count + 1}번`);
      }
      expect(problems).toEqual([]);
      await context.close();
    },
  );

  test("text that is dropped on it is read like a paste", async () => {
    const { context, page, problems } = await visit();
    await page.goto(`${server.url}/amount`, { waitUntil: "networkidle" });
    const drop = async (text: string) => {
      await page.evaluate((it) => {
        const source = document.querySelector("h1") as HTMLElement;
        source.textContent = it;
        getSelection()?.selectAllChildren(source);
      }, text);
      const from = await page.locator("h1").boundingBox();
      const to = await amount(page).boundingBox();
      if (!from || !to) throw new Error("Nothing to drag.");
      await page.mouse.move(from.x + 15, from.y + from.height / 2);
      await page.mouse.down();
      // Without a pause the browser takes it for selecting text.
      await page.waitForTimeout(300);
      await page.mouse.move(to.x + to.width - 60, to.y + to.height / 2, { steps: 10 });
      await page.mouse.up();
    };
    await drop("12,000원");
    await expect.poll(() => amount(page).inputValue()).toBe("12,000");
    await drop("1만 2천원");
    await page.waitForTimeout(200);
    expect(await amount(page).inputValue()).toBe("12,000");
    await save(page).click();
    await expect.poll(() => said(page, "보낸 값"), { timeout: 5000 }).toBe("12000 / 12.5");
    expect(problems).toEqual([]);
    await context.close();
  });

  test("before React arrives, another amount than the one that shows is never sent", async () => {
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
    await page.goto(`${server.url}/amount`, { waitUntil: "commit" });
    await amount(page).click();
    await page.keyboard.type("15000");
    await page.getByLabel("함께 쓴 돈").fill("7000원");
    // Or else React was there already, and nothing was tested.
    expect(held).toBeGreaterThan(0);
    expect(await isReady(page)).toBe(false);
    await save(page).click();
    await page.waitForTimeout(300);
    expect(await said(page, "받은 답")).toBe("0번");
    release();
    await expect.poll(() => isReady(page), { timeout: 5000 }).toBe(true);
    await expect.poll(() => amount(page).inputValue()).toBe("15,000");
    await expect.poll(() => said(page, "제품이 아는 값")).toBe("7000");
    expect(await page.getByLabel("함께 쓴 돈").inputValue()).toBe("7,000");
    await save(page).click();
    await expect.poll(() => said(page, "보낸 값"), { timeout: 5000 }).toBe("15000 / 12.5");
    expect(problems).toEqual([]);
    await context.close();
  });
}
