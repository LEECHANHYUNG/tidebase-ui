import {
  type Browser,
  type BrowserContextOptions,
  chromium,
  type Locator,
  type Page,
} from "playwright";
import { afterAll, beforeAll, describe, expect, inject, test } from "vitest";
import { DESKTOP, open, PHONE, useBrowser } from "./open";

// The three screens on the landing page, which work together, and how the page fits.

const url = inject("url");

useBrowser();

const screens = (page: Page) => page.locator("[data-sample-screens]");

/** The button saves nothing until React is there. On a busy computer the network is idle before. */
const whenReady = (page: Page) => screens(page).locator("form [type=submit]").waitFor();

async function openLanding(options?: BrowserContextOptions, own?: Browser) {
  const opened = await open(url, options, own);
  await whenReady(opened.page);
  return opened;
}

const shopsIn = (page: Page) =>
  page.getByRole("list", { name: "최근 내역" }).getByRole("listitem").allInnerTexts();
/** The text of the card that has this title. */
const readCard = async (page: Page, title: string) =>
  (
    await screens(page)
      .locator(":scope > div > div")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) })
      .innerText()
  ).replace(/\s+/g, " ");

interface Entry {
  shop: string;
  amount?: string;
  category?: string;
}

async function save(page: Page, { shop, amount, category }: Entry) {
  const form = screens(page).locator("form");
  if (amount) await form.getByLabel("금액").fill(amount);
  if (category) await form.getByRole("radio", { name: category }).click();
  await form.getByLabel("가게").fill(shop);
  await form.getByRole("button", { name: "저장" }).click();
  await expect.poll(() => form.getByRole("status").textContent()).toContain(`${shop}에서 쓴`);
}

test("what is saved is the first entry, and part of every sum", async () => {
  const { page, problems, close } = await openLanding({ viewport: DESKTOP });
  const before = await readCard(page, "이번 달 쓴 돈");
  expect(before).toContain("1,069,300원 남은 예산 130,700원 한 달 예산 1,200,000원");
  expect(before).toContain("여가 163,000원");

  await save(page, { shop: "바다서점", amount: "30000", category: "여가" });
  const [first, second] = await shopsIn(page);
  expect(first?.replace(/\s+/g, " ")).toBe("바다서점 여가 · 오늘 −30,000원");
  expect(second).toContain("새벽김밥");
  const after = await readCard(page, "이번 달 쓴 돈");
  expect(after).toContain("1,099,300원 남은 예산 100,700원");
  expect(after).toContain("여가 193,000원");
  expect(after).toContain("식비 486,200원");
  expect(problems).toEqual([]);
  await close();
});

test("the sums at the start are the sums of the categories", async () => {
  const { page, close } = await openLanding({ viewport: DESKTOP });
  const amounts = await page
    .getByRole("list", { name: "분류별 금액" })
    .getByRole("listitem")
    .allInnerTexts();
  const sum = amounts.reduce((all, it) => all + Number(it.replace(/\D/g, "")), 0);
  expect(amounts).toHaveLength(4);
  expect(await readCard(page, "이번 달 쓴 돈")).toContain(`${sum.toLocaleString("ko")}원`);
  await close();
});

test("more than the budget is said in words, and only then", async () => {
  const { page, close } = await openLanding({ viewport: DESKTOP });
  const status = screens(page).getByRole("status").last();
  // Exactly the budget is not over it.
  await save(page, { shop: "바다서점", amount: "130700" });
  expect(await readCard(page, "이번 달 쓴 돈")).toContain("1,200,000원 남은 예산 0원");
  expect(await status.textContent()).toBe("");
  await save(page, { shop: "바다서점", amount: "1000" });
  expect(await readCard(page, "이번 달 쓴 돈")).toContain("넘은 금액 1,000원");
  expect(await status.textContent()).toBe("예산 넘음");
  await close();
});

test("the chips filter all entries, and saving shows the new one again", async () => {
  const { page, close } = await openLanding({ viewport: DESKTOP });
  const chip = page.getByRole("group", { name: "보일 분류" }).getByRole("button", { name: "교통" });
  const all = await shopsIn(page);
  expect(all).toHaveLength(5);
  await chip.click();
  const shown = await shopsIn(page);
  expect(shown.every((it) => it.includes("교통"))).toBe(true);
  // One of them was too old to be among the five.
  expect(shown.filter((it) => !all.includes(it))).toHaveLength(1);

  await save(page, { shop: "바다서점", category: "식비" });
  expect((await shopsIn(page))[0]).toContain("바다서점");
  expect(await chip.getAttribute("aria-pressed")).toBe("false");
  await close();
});

test("the list keeps its height, however much is saved", async () => {
  const { page, close } = await openLanding();
  const list = page.getByRole("list", { name: "최근 내역" });
  const { height } = (await list.boundingBox())!;
  for (let count = 1; count <= 6; count++) {
    await save(page, { shop: `바다서점 ${count}` });
    expect(await shopsIn(page)).toHaveLength(5);
  }
  expect((await shopsIn(page))[0]).toContain("바다서점 6");
  expect((await list.boundingBox())!.height).toBe(height);
  await close();
});

test("another category takes back what was said about saving, and too much is not saved", async () => {
  const { page, close } = await openLanding();
  const form = screens(page).locator("form");
  await save(page, { shop: "바다서점" });
  await form.getByRole("radio", { name: "생활" }).click();
  await expect.poll(() => form.getByRole("status").textContent()).toBe("");
  await form.getByLabel("금액").fill("1000001");
  await form.getByRole("button", { name: "저장" }).click();
  await expect.poll(() => form.innerText()).toContain("1,000,000원까지 적을 수 있습니다.");
  expect(await form.getByRole("status").textContent()).toBe("");
  await close();
});

test("the screens work with the keyboard alone, and the bar at the top covers nothing", async () => {
  const { page, close } = await openLanding();
  const focused = () =>
    page.evaluate(() => {
      const it = document.activeElement!;
      const { top, bottom } = it.getBoundingClientRect();
      const bar = document.querySelector("#nd-nav")!.getBoundingClientRect().bottom;
      return {
        isInside: it.closest("[data-sample-screens]") !== null,
        isInBar: it.closest("#nd-nav") !== null,
        text: it.textContent || document.querySelector(`label[for="${it.id}"]`)?.textContent,
        isInView: top >= bar && bottom <= innerHeight,
      };
    });
  /** Presses the key until the focus has gone through the screens. */
  const walk = async (key: string) => {
    const stops = [];
    for (let presses = 0; presses < 60; presses++) {
      await page.keyboard.press(key);
      const now = await focused();
      if (now.isInside) stops.push(now);
      else if (stops.length > 0) break;
    }
    return stops;
  };
  const stops = await walk("Tab");
  expect(stops.map(({ text }) => text)).toEqual([
    "금액필수",
    "식비",
    "가게필수",
    "저장",
    "식비",
    "생활",
    "여가",
    "교통",
  ]);
  expect(stops.filter(({ isInView }) => !isInView)).toEqual([]);
  // On the way back everything comes from above, where the bar is.
  const back = await walk("Shift+Tab");
  expect(back.map(({ text }) => text)).toEqual(stops.map(({ text }) => text).reverse());
  expect(back.filter(({ isInView }) => !isInView)).toEqual([]);

  await screens(page).locator("form").getByLabel("금액").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Tab");
  await page.keyboard.type("바다서점");
  await page.keyboard.press("Enter");
  await expect
    .poll(async () => (await shopsIn(page))[0]?.replace(/\s+/g, " "))
    .toBe("바다서점 생활 · 오늘 −18,500원");
  await close();
});

test("the bar at the top covers neither a heading that was jumped to nor a link", async () => {
  const { page, close } = await openLanding({ viewport: DESKTOP });
  const main = page.getByRole("main");
  const isBelowTheBar = (it: Locator) =>
    it.evaluate(
      (element) =>
        element.getBoundingClientRect().top >=
        document.querySelector("#nd-nav")!.getBoundingClientRect().bottom,
    );
  await main.getByRole("link", { name: "컴포넌트 보기" }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect.poll(() => isBelowTheBar(main.locator("#컴포넌트"))).toBe(true);

  // Fields and buttons keep their own distance. A plain link relies on the page.
  const cards = main.locator("[data-component-card] > a");
  const card = cards.nth(6);
  await cards.nth(7).focus();
  await card.evaluate((it) => scrollBy(0, it.getBoundingClientRect().top - 4));
  expect(await isBelowTheBar(card)).toBe(false);
  await page.keyboard.press("Shift+Tab");
  expect(await card.evaluate((it) => it === document.activeElement)).toBe(true);
  await expect.poll(() => isBelowTheBar(card)).toBe(true);
  await close();
});

/** Below the bar, and in the upper half of the screen. */
const expectAtHeading = (page: Page, message: string) =>
  expect
    .poll(
      () =>
        page.locator("#컴포넌트").evaluate((it) => {
          const { top } = it.getBoundingClientRect();
          const bar = document.querySelector("#nd-nav")!.getBoundingClientRect().bottom;
          return top >= bar && top < innerHeight / 2;
        }),
      { message, timeout: 3000 },
    )
    .toBe(true);

test.each([
  { viewport: PHONE, id: "컴포넌트", tag: "H2" },
  { viewport: DESKTOP, id: "컴포넌트", tag: "H2" },
  { viewport: PHONE, id: "필요한-것", tag: "H3" },
  { viewport: DESKTOP, id: "필요한-것", tag: "H3" },
])("/#$id opens at its heading at $viewport.width px", async ({ viewport, id, tag }) => {
  const { page, close } = await open(`${url}/#${id}`, { viewport });
  const heading = page.locator(`[id="${id}"]`);
  // Next to its text the heading has a button that copies the link.
  expect(await heading.evaluate((it) => [it.tagName, it.querySelector("a")?.textContent])).toEqual([
    tag,
    id.replace("-", " "),
  ]);
  // The end of the page can come before a heading near it is at the top.
  await expect
    .poll(
      () =>
        heading.evaluate((it) => {
          const { top, bottom } = it.getBoundingClientRect();
          const bar = document.querySelector("#nd-nav")!.getBoundingClientRect().bottom;
          return scrollY > 0 && top >= bar && bottom <= innerHeight;
        }),
      { timeout: 3000 },
    )
    .toBe(true);
  await close();
});

const goToTop = (page: Page) => page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
/** The name of the site leads to the top of the page, and takes the heading out of the address. */
async function expectNameGoesToTop(page: Page, message: string) {
  await page.locator("#nd-nav").getByRole("link", { name: "tidebase-ui", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => scrollY), { message: `${message}, scrollY`, timeout: 3000 })
    .toBe(0);
  await expect.poll(() => page.url(), { message: `${message}, address` }).toBe(`${url}/`);
}

describe.each([
  { what: "the bar at the top", area: "#nd-nav", name: "컴포넌트" },
  { what: "the first screen", area: "main .hero", name: "컴포넌트 보기" },
])("the link to the components in $what", ({ area, name }) => {
  test.each(["/", "/#컴포넌트"])("goes there every time, from %s", async (path) => {
    const { page, problems, close } = await open(url + path, { viewport: DESKTOP });
    const link = page.locator(area).getByRole("link", { name, exact: true });
    for (let time = 1; time <= 3; time++) {
      await goToTop(page);
      await link.click();
      await expectAtHeading(page, `click ${time}`);
    }
    expect(decodeURI(page.url())).toBe(`${url}/#컴포넌트`);
    expect(problems).toEqual([]);
    await close();
  });

  test("lets the next Tab go on from there, every time", async () => {
    const { page, close } = await open(url, { viewport: DESKTOP });
    const link = page.locator(area).getByRole("link", { name, exact: true });
    for (let time = 1; time <= 2; time++) {
      await goToTop(page);
      await link.focus();
      await page.keyboard.press("Enter");
      await expectAtHeading(page, `time ${time}`);
      await page.keyboard.press("Tab");
      // The first stop from there on is the link that the heading itself has.
      expect(
        await page.evaluate(() => document.activeElement!.closest("main h2")?.id),
        `time ${time}`,
      ).toBe("컴포넌트");
    }
    await close();
  });

  test("lets the way back from an article show this page again", async () => {
    const { page, close } = await open(url, { viewport: DESKTOP });
    const link = page.locator(area).getByRole("link", { name, exact: true });
    for (let time = 1; time <= 2; time++) {
      await goToTop(page);
      await link.click();
      await expectAtHeading(page, `click ${time}`);
    }
    await page.locator("[data-component-card] > a").first().click();
    await page.waitForURL(`${url}/button`);
    await page.getByRole("heading", { level: 1, name: "버튼" }).waitFor();
    await page.goBack();
    await screens(page).waitFor({ timeout: 5000 });
    expect(decodeURI(page.url())).toBe(`${url}/#컴포넌트`);
    await close();
  });

  test("lets the name of the site go back to the top, every time", async () => {
    const { page, problems, close } = await open(url, { viewport: DESKTOP });
    const link = page.locator(area).getByRole("link", { name, exact: true });
    for (let time = 1; time <= 2; time++) {
      await link.click();
      await expectAtHeading(page, `click ${time}`);
      await expectNameGoesToTop(page, `time ${time}`);
    }
    expect(problems).toEqual([]);
    await close();
  });

  test.each([
    { how: "the middle button", options: { button: "middle" as const } },
    { how: "Ctrl or Cmd", options: { modifiers: ["ControlOrMeta" as const] } },
  ])("opens a new tab with $how, and this one stays", async ({ options }) => {
    const { page, close } = await open(url, { viewport: DESKTOP });
    const link = page.locator(area).getByRole("link", { name, exact: true });
    const [tab] = await Promise.all([page.context().waitForEvent("page"), link.click(options)]);
    await tab.waitForURL(`${url}/#컴포넌트`);
    await expectAtHeading(tab, "the new tab");
    expect(page.url()).toBe(`${url}/`);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await close();
  });
});

test.each(["/", "/#컴포넌트"])(
  "the link to the components in the menu of a phone closes it and goes there every time, from %s",
  async (path) => {
    const { page, close } = await open(url + path);
    const menu = page.locator("#nd-nav").getByRole("button", { name: "메뉴" });
    const link = page.locator("#nd-nav").getByRole("link", { name: "컴포넌트", exact: true });
    for (let time = 1; time <= 3; time++) {
      await goToTop(page);
      await menu.click();
      await link.click();
      await expectAtHeading(page, `click ${time}`);
      await expect.poll(() => menu.getAttribute("aria-expanded")).toBe("false");
      await expect.poll(() => link.count()).toBe(0);
    }
    await close();
  },
);

test("the name of the site goes back to the top after the menu of a phone, every time", async () => {
  const { page, problems, close } = await open(url);
  const bar = page.locator("#nd-nav");
  for (let time = 1; time <= 2; time++) {
    await bar.getByRole("button", { name: "메뉴" }).click();
    await bar.getByRole("link", { name: "컴포넌트", exact: true }).click();
    await expectAtHeading(page, `click ${time}`);
    await expectNameGoesToTop(page, `time ${time}`);
  }
  expect(problems).toEqual([]);
  await close();
});

describe("before React is there", () => {
  /** The page without its scripts, as on a slow network, until they are let go. */
  async function openWithoutScripts() {
    const opened = await open("about:blank");
    const { page } = opened;
    let letGo = () => {};
    const released = new Promise<void>((resolve) => {
      letGo = resolve;
    });
    await page.route(/\.js(\?|$)/, async (route) => {
      await released;
      await route.continue();
    });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.evaluate(async () => {
      document.documentElement.dataset.first = "";
      await document.fonts.ready;
    });
    return { ...opened, letGo };
  }

  test.each([
    { how: "the button", typed: undefined, won: "18,500", total: "1,087,800" },
    { how: "the button", typed: "30000", won: "30,000", total: "1,099,300" },
    { how: "Enter", typed: undefined, won: "18,500", total: "1,087,800" },
    { how: "Enter", typed: "30000", won: "30,000", total: "1,099,300" },
  ])(
    "nothing that was typed is lost by $how, and it is saved afterwards: $typed",
    async ({ how, typed, won, total }) => {
      const { page, problems, letGo, close } = await openWithoutScripts();
      const form = screens(page).locator("form");
      const [amount, shop] = [form.getByLabel("금액"), form.getByLabel("가게")];
      const save = form.getByRole("button", { name: "저장" });
      if (typed) await amount.fill(typed);
      await shop.fill("바다서점");
      const press = () => (how === "Enter" ? shop.press("Enter") : save.click());
      await press();
      expect(page.url()).toBe(`${url}/`);
      expect(await shop.inputValue()).toBe("바다서점");
      if (typed) expect(await amount.inputValue()).toBe(typed);
      const sizes = async () => [
        await save.boundingBox(),
        await form.boundingBox(),
        await form.locator("..").boundingBox(),
      ];
      const before = await sizes();

      letGo();
      await whenReady(page);
      expect(await shop.inputValue()).toBe("바다서점");
      expect((await amount.inputValue()).replace(",", "")).toBe(typed ?? "18500");
      expect(await sizes()).toEqual(before);
      await press();
      await expect
        .poll(() => form.getByRole("status").textContent())
        .toBe(`바다서점에서 쓴 ${won}원을 저장했습니다. 이번 달 쓴 돈은 ${total}원입니다.`);
      expect(page.url()).toBe(`${url}/`);
      // Still the same document.
      expect(await page.evaluate(() => "first" in document.documentElement.dataset)).toBe(true);
      expect(problems).toEqual([]);
      await close();
    },
  );

  test("without JavaScript a sentence is in the place of the button", async () => {
    const { page, close } = await open(url, { javaScriptEnabled: false });
    const form = screens(page).locator("form");
    expect(await form.locator("button", { hasText: "저장" }).isVisible()).toBe(false);
    // Playwright never looks for text in this tag.
    const sentence = form.locator("noscript p");
    expect(await sentence.innerText()).toBe("자바스크립트를 켜야 저장할 수 있습니다.");
    expect(await sentence.isVisible()).toBe(true);
    await form.getByLabel("가게").fill("바다서점");
    await form.getByLabel("가게").press("Enter");
    expect(page.url()).toBe(`${url}/`);
    expect(await form.getByLabel("가게").inputValue()).toBe("바다서점");
    await close();
  });

  test("with JavaScript nothing says that it is off", async () => {
    const { page, close } = await openLanding();
    expect(await screens(page).innerText()).not.toContain("자바스크립트");
    await close();
  });
});

test("saving the same again says something new, and nothing is not saved", async () => {
  const { page, close } = await openLanding();
  const form = screens(page).locator("form");
  const status = form.getByRole("status");
  await form.getByLabel("가게").fill("서점");
  for (const total of ["1,087,800", "1,106,300"]) {
    await form.getByRole("button", { name: "저장" }).click();
    await expect
      .poll(() => status.textContent())
      .toBe(`서점에서 쓴 18,500원을 저장했습니다. 이번 달 쓴 돈은 ${total}원입니다.`);
  }
  await form.getByLabel("금액").fill("0");
  await form.getByRole("button", { name: "저장" }).click();
  await expect.poll(() => form.innerText()).toContain("1원부터 적을 수 있습니다.");
  expect(await status.textContent()).toBe("");
  await close();
});

/** What is wider than its card, or than the screen. */
const findOutside = (page: Page) =>
  screens(page).evaluate((root) => {
    const cards = [...root.querySelectorAll(":scope > div > div")];
    return cards
      .flatMap((card) => {
        const { right } = card.getBoundingClientRect();
        const limit = Math.min(right, document.documentElement.clientWidth) + 0.5;
        return [card, ...card.querySelectorAll("*")].filter(
          (it) => it.getBoundingClientRect().right > limit,
        );
      })
      .map((it) => it.outerHTML.slice(0, 80));
  });
const widthOf = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

test.each([320, 390, 1280])(
  "a long name without a space stays in its card at %i px",
  async (width) => {
    const { page, close } = await openLanding({ viewport: { width, height: 800 } });
    await save(page, { shop: "김밥천국강남역삼테헤란로본점별관이층안쪽가게" });
    expect(await findOutside(page)).toEqual([]);
    expect(await widthOf(page)).toBe(width);
    await close();
  },
);

describe.each([16, 20, 24, 32])("with %i px as the size of text in the browser", (size) => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch({ args: [`--blink-settings=defaultFontSize=${size}`] });
  });
  afterAll(() => browser?.close());

  test.each([320, 390])("the sum stays in its card and in one line at %i px", async (width) => {
    const { page, close } = await openLanding({ viewport: { width, height: 800 } }, browser);
    const total = screens(page).locator("p", { hasText: /^[\d,]+원$/ });
    const check = async (text: string) => {
      expect(await total.textContent()).toBe(text);
      expect.soft(await widthOf(page), text).toBe(width);
      expect.soft(await findOutside(page), text).toEqual([]);
      const { lines, fontSize, root } = await total.evaluate((it) => {
        const range = document.createRange();
        range.selectNodeContents(it);
        const { fontSize } = getComputedStyle(it);
        return {
          // Boxes of the number and of the word after it, which is lower but not below.
          lines: range.getBoundingClientRect().height / Number.parseFloat(fontSize),
          fontSize,
          root: getComputedStyle(document.documentElement).fontSize,
        };
      });
      expect(root).toBe(`${size}px`);
      expect.soft(lines, text).toBeLessThan(1.6);
      // It never gets smaller than for everybody else.
      expect.soft(Number.parseFloat(fontSize), text).toBeGreaterThanOrEqual(42);
      if (size === 16) expect.soft(fontSize).toBe("42px");
    };
    await check("1,069,300원");
    for (let count = 0; count < 10; count++) {
      await save(page, { shop: "바다서점", amount: "1000000" });
    }
    await check("11,069,300원");
    await close();
  });
});

test("the screens look the same when the site allows no inline styles", async () => {
  const look = async (isStrict: boolean) => {
    const { page, close } = await open("about:blank", { viewport: DESKTOP });
    if (isStrict) {
      await page.route(`${url}/`, async (route) => {
        const response = await route.fetch();
        const headers = { ...response.headers(), "content-security-policy": "style-src 'self'" };
        await route.fulfill({ response, headers });
      });
    }
    await page.goto(url, { waitUntil: "networkidle" });
    const found = await screens(page).evaluate((root) => ({
      // The policy is there, or the comparison would prove nothing.
      isStopped: (() => {
        const probe = document.body.appendChild(document.createElement("i"));
        probe.setAttribute("style", "position: fixed");
        const { position } = getComputedStyle(probe);
        probe.remove();
        return position !== "fixed";
      })(),
      inline: root.querySelectorAll("[style]").length,
      looks: [root, ...root.querySelectorAll("*")].map((it) => {
        const { padding, margin, gap, display, backgroundColor, borderRadius, fontSize } =
          getComputedStyle(it);
        const { x, y, width, height } = it.getBoundingClientRect();
        return [it.localName, padding, margin, gap, display, backgroundColor, borderRadius]
          .concat(fontSize, [x, y, width, height].map(Math.round).join())
          .join(" | ");
      }),
    }));
    await close();
    return found;
  };
  const [usual, strict] = [await look(false), await look(true)];
  expect(usual.isStopped).toBe(false);
  expect(strict.isStopped).toBe(true);
  expect(usual.inline).toBe(0);
  expect(strict.looks).toEqual(usual.looks);
});

describe.each([
  { what: "a small phone", width: 320, height: 568 },
  { what: "200% on a screen of 1280px", width: 640, height: 450 },
])("$what", (viewport) => {
  test("nothing makes the page scroll sideways, also with large sums", async () => {
    const { page, close } = await openLanding({ viewport });
    const width = () => page.evaluate(() => document.documentElement.scrollWidth);
    expect(await width()).toBe(viewport.width);
    for (let count = 0; count < 10; count++) {
      await save(page, { shop: "모퉁이 식당 세 번째 골목 안쪽 지점", amount: "1000000" });
    }
    expect(await readCard(page, "이번 달 쓴 돈")).toContain("11,069,300원");
    expect(await width()).toBe(viewport.width);
    const outside = await screens(page).evaluate((root) =>
      [...root.querySelectorAll("*")]
        .filter((it) => it.getBoundingClientRect().right > innerWidth)
        .map((it) => it.outerHTML.slice(0, 80)),
    );
    expect(outside).toEqual([]);
    await close();
  });
});

test.each([
  { ...PHONE, height: 844 },
  { width: 1440, height: 900 },
])("the first look at $width x $height has the whole field for the amount", async (viewport) => {
  const { page, close } = await openLanding({ viewport });
  const amount = (await screens(page).locator("form").getByLabel("금액").boundingBox())!;
  expect(amount.y + amount.height).toBeLessThanOrEqual(viewport.height);
  await close();
});

test.each([
  { width: 768, inRow: 2 },
  { width: 1024, inRow: 2 },
  { width: 1440, inRow: 3 },
])("the cards next to each other are as high at $width px, also after saving", async (it) => {
  const { page, close } = await openLanding({ viewport: { width: it.width, height: 900 } });
  const readRow = async () => {
    const boxes = await screens(page)
      .locator(":scope > div > div")
      .evaluateAll((all) => all.map((card) => card.getBoundingClientRect().toJSON() as DOMRect));
    expect(boxes).toHaveLength(3);
    const row = boxes.filter(({ top }) => top === boxes[0]!.top);
    expect(row).toHaveLength(it.inRow);
    return row.map(({ height }) => Math.round(height));
  };
  const before = await readRow();
  expect(new Set(before).size, before.join()).toBe(1);
  await save(page, { shop: "바다서점" });
  const after = await readRow();
  // The sentence about saving makes the form longer.
  expect(after[0]).toBeGreaterThan(before[0]!);
  expect(new Set(after).size, after.join()).toBe(1);
  await close();
});

test("the preview of a component shows something, and nothing in it is cut off", async () => {
  const { page, close } = await openLanding({ viewport: DESKTOP });
  const cut = await page.locator("[data-component-card]").evaluateAll((all) =>
    all.flatMap((card) => {
      const preview = card.querySelector("[inert]")!;
      const box = preview.getBoundingClientRect();
      // A menu that is closed is in there too, but it is not drawn, so it has no place.
      const drawn = [...preview.children].filter((it) => it.getClientRects().length > 0);
      const isCut = drawn.some((it) => {
        const { top, bottom, left, right } = it.getBoundingClientRect();
        return top < box.top || bottom > box.bottom || left < box.left || right > box.right;
      });
      return isCut || drawn.length === 0 ? [card.querySelector("a")!.textContent] : [];
    }),
  );
  expect(cut).toEqual([]);
  await close();
});

test("the edges of the cards show in high contrast mode", async () => {
  const { page, close } = await openLanding({ viewport: DESKTOP, forcedColors: "active" });
  const { edges, background } = await screens(page).evaluate((root) => ({
    background: getComputedStyle(document.body).backgroundColor,
    edges: [...root.querySelectorAll("h3")].map((title) => {
      let card: Element = title;
      while (getComputedStyle(card).borderRadius === "0px") card = card.parentElement!;
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(card);
      return { outlineStyle, outlineWidth, outlineColor };
    }),
  }));
  expect(edges).toHaveLength(3);
  for (const { outlineStyle, outlineWidth, outlineColor } of edges) {
    expect([outlineStyle, outlineWidth]).toEqual(["solid", "1px"]);
    expect([background, "rgba(0, 0, 0, 0)"]).not.toContain(outlineColor);
  }
  await close();
});

test("an article opens from the landing page, and the way back, without a new document", async () => {
  const { page, problems, close } = await openLanding({ viewport: DESKTOP });
  await page.evaluate(() => {
    document.documentElement.dataset.first = "";
  });
  await page.locator("#nd-nav").getByRole("link", { name: "설치" }).click();
  await page.waitForURL(`${url}/install`);
  await page.locator("#nd-sidebar").getByRole("link", { name: "소개" }).click();
  await screens(page).waitFor();
  expect(await page.evaluate(() => "first" in document.documentElement.dataset)).toBe(true);
  expect(problems).toEqual([]);
  await close();
});
