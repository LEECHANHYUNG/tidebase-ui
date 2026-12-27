import type { BrowserContextOptions, Locator, Page } from "playwright";
import { describe, expect, inject, test } from "vitest";
import { DESKTOP, open, PHONE, useBrowser } from "./open";

// The three screens on the landing page, which work together, and how the page fits.

const url = inject("url");

useBrowser();

/**
 * Waits until React has the form. On a busy computer the network is idle before that, and a form
 * that is sent then loads the page again instead of saving.
 */
async function openLanding(options?: BrowserContextOptions) {
  const opened = await open(url, options);
  await opened.page.waitForFunction(() => {
    const form = document.querySelector("[data-sample-screens] form");
    return form && Object.keys(form).some((key) => key.startsWith("__reactProps"));
  });
  return opened;
}

const screens = (page: Page) => page.locator("[data-sample-screens]");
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
  await expect.poll(() => form.innerText()).toContain("1,000,000원까지 적을 수 있어요.");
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
  const heading = main.locator("#컴포넌트");
  await expect.poll(() => isBelowTheBar(heading)).toBe(true);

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
])("the first look at $width x $height has the start of the screens", async (viewport) => {
  const { page, close } = await openLanding({ viewport });
  const amount = (await screens(page).locator("form").getByLabel("금액").boundingBox())!;
  expect(amount.y + amount.height).toBeLessThanOrEqual(viewport.height);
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
