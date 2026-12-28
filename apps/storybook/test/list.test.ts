import type { Page } from "playwright";
import { describe, expect, test } from "vitest";
import { findViolations, inTheme, openStories, screens } from "./open-stories";

// What the sample screen of transactions does. That it fits is in screens.test.ts.

const { open } = openStories();
const DEFAULT = "screens-list--default";
/** Longer than the screen waits before it says anything. */
const PAUSE = 1300;

async function openList(story = DEFAULT, width?: number) {
  const { page, problems } = await open(story, width);
  const screen = inTheme(page, "light").locator("[data-screen]");
  const rows = screen.getByRole("listitem").filter({ has: page.locator("svg") });
  return {
    page,
    problems,
    screen,
    field: screen.getByRole("searchbox"),
    chip: (name: string) => screen.getByRole("button", { name, exact: true }),
    /** The names of the shops, from top to bottom. */
    shops: async () => {
      const texts = await rows.filter({ hasNot: page.getByRole("link") }).allInnerTexts();
      return texts.map((it) => it.split("\n")[0]);
    },
    chipsThatAreOn: () =>
      screen.getByRole("group").getByRole("button", { pressed: true }).allInnerTexts(),
  };
}

const EVERY_SHOP = [
  ...["새벽김밥", "모퉁이책방", "달밤국수", "심야 택시", "12월 월급", "온동네마트", "한걸음약국"],
  ...["골목슈퍼", "바람카페", "버스 정기권", "달빛극장", "모서리식당"],
];

test("the stories of the list are there", () => {
  expect(screens).toEqual(
    expect.arrayContaining(
      ["default", "nothing-found", "large-amounts", "long-english"].map(
        (it) => `screens-list--${it}`,
      ),
    ),
  );
});

test("each day has a card with its transactions and what was spent", async () => {
  const { page, screen, shops } = await openList();
  expect(await shops()).toEqual(EVERY_SHOP);
  const day = screen.getByRole("list", { name: "12월 24일 목요일" });
  expect((await day.innerText()).split("\n")).toEqual([
    ...["12월 월급", "수입", "+2,850,000원"],
    ...["온동네마트", "생활", "−67,300원"],
    ...["한걸음약국", "기타", "−12,400원"],
  ]);
  // The income is not part of it.
  await screen.getByText("지출 79,700원").waitFor();
  await page.close();
});

// The goal of docs/design is six. The chips take two lines, and the sixth is behind the tabs.
test("five transactions are all there above the tabs on a phone", async () => {
  const { page, screen } = await openList();
  const tabs = (await screen.getByRole("navigation").getByRole("list").boundingBox())!;
  const bottoms = await screen
    .getByRole("list", { name: /요일$/ })
    .getByRole("listitem")
    .evaluateAll((all) => all.map((it) => it.getBoundingClientRect().bottom));
  expect(bottoms.filter((it) => it <= tabs.y)).toHaveLength(5);
  await page.close();
});

test("the chips filter by category, and the first one turns them off", async () => {
  const { page, screen, chip, shops, chipsThatAreOn } = await openList();
  expect(await chipsThatAreOn()).toEqual(["전체"]);

  await chip("식비").click();
  expect(await chipsThatAreOn()).toEqual(["식비"]);
  expect(await shops()).toEqual(["새벽김밥", "달밤국수", "바람카페", "모서리식당"]);
  // Of what shows, not of the whole day.
  await screen.getByText("지출 8,500원").waitFor();

  await chip("교통").click();
  expect(await chipsThatAreOn()).toEqual(["식비", "교통"]);
  expect(await shops()).toEqual([
    ...["새벽김밥", "달밤국수", "심야 택시", "바람카페", "버스 정기권", "모서리식당"],
  ]);

  await chip("전체").click();
  expect(await chipsThatAreOn()).toEqual(["전체"]);
  expect(await shops()).toEqual(EVERY_SHOP);

  // There is nothing to turn off, so it stays on.
  await chip("전체").click();
  expect(await chipsThatAreOn()).toEqual(["전체"]);

  await chip("기타").click();
  await chip("기타").click();
  expect(await chipsThatAreOn()).toEqual(["전체"]);
  expect(await shops()).toEqual(EVERY_SHOP);
  await page.close();
});

describe("the search", () => {
  test("finds the name of a shop and a memo, together with the chips", async () => {
    const { page, screen, field, chip, shops } = await openList();
    await field.fill("김밥");
    expect(await shops()).toEqual(["새벽김밥"]);
    await field.fill("심야");
    expect(await shops()).toEqual(["심야 택시", "달빛극장"]);
    await chip("여가").click();
    expect(await shops()).toEqual(["달빛극장"]);
    // Not everyone writes the space, and a keyboard of a phone adds one at the end.
    await chip("전체").click();
    await field.fill("심야택시 ");
    expect(await shops()).toEqual(["심야 택시"]);

    await field.fill("우주선");
    expect(await shops()).toEqual([]);
    await screen.getByRole("heading", { name: "맞는 내역이 없어요" }).waitFor();
    await field.fill("");
    expect(await shops()).toEqual(EVERY_SHOP);
    await page.close();
  });

  test("does not care about capital letters", async () => {
    const { page, field, shops } = await openList("screens-list--long-english");
    await field.fill("eggs");
    expect(await shops()).toEqual(["Neighborhood Supermarket"]);
    await page.close();
  });

  // What the field says after each key. A character that is done comes before the `|`.
  test.each([
    ["새벽김밥", ["|ㅅ", "|새", "|샙", "새|벼", "새|벽"]],
    ["골목슈퍼", ["|ㄷ", "|다", "|달", "|닭", "달|갸", "달|걀"]],
    ["모서리식당", ["|ㄱ", "|고", "|과", "|광", "과|이", "과|일"]],
    // Some keyboards leave the consonant next to the character.
    ["새벽김밥", ["새|ㅂ", "새|벼", "새|벽"]],
  ])("finds %s after every key: %j", async (shop, steps) => {
    const { page, screen, field, shops } = await openList();
    const keyboard = await page.context().newCDPSession(page);
    await field.click();
    // It could also be there for a moment only.
    await screen.evaluate((it) => {
      const seen = window as unknown as { wasEmpty: boolean };
      seen.wasEmpty = false;
      new MutationObserver(() => {
        if (it.textContent?.includes("맞는 내역이 없어요")) seen.wasEmpty = true;
      }).observe(it, { childList: true, subtree: true, characterData: true });
    });
    let done = "";
    for (const step of steps) {
      const [before = "", open = ""] = step.split("|");
      if (before !== done) {
        await keyboard.send("Input.insertText", { text: before.slice(done.length) });
        done = before;
      }
      await keyboard.send("Input.imeSetComposition", {
        text: open,
        selectionStart: open.length,
        selectionEnd: open.length,
      });
      expect(await field.inputValue()).toBe(before + open);
      expect(await shops()).toContain(shop);
    }
    expect(await shops()).toEqual([shop]);
    expect(await page.evaluate(() => (window as unknown as { wasEmpty: boolean }).wasEmpty)).toBe(
      false,
    );
    await page.close();
  });
});

describe("screen readers", () => {
  /** What the status says from now on, one after the other. */
  async function listen({ page, screen }: { page: Page; screen: ReturnType<Page["locator"]> }) {
    const status = screen.getByRole("status");
    expect(await status.textContent()).toBe("");
    await status.evaluate((it) => {
      const heard: string[] = [];
      Object.assign(window, { heard });
      new MutationObserver(() => {
        if (it.textContent) heard.push(it.textContent);
      }).observe(it, { childList: true, subtree: true, characterData: true });
    });
    return async () => {
      await page.waitForTimeout(PAUSE);
      return page.evaluate(() =>
        (window as unknown as { heard: string[] }).heard.splice(0, Number.POSITIVE_INFINITY),
      );
    };
  }

  test("hear how many were found, once the user pauses", async () => {
    const list = await openList();
    const { page, field, chip } = list;
    const heard = await listen(list);
    // Nobody has asked for anything yet.
    expect(await heard()).toEqual([]);

    await field.pressSequentially("심야", { delay: 100 });
    expect(await heard()).toEqual(["내역 2건"]);
    // The same count is news again, because it is of something else.
    await field.fill("달빛");
    expect(await heard()).toEqual(["내역 1건"]);
    await field.fill("김밥");
    expect(await heard()).toEqual(["내역 1건"]);

    await field.fill("우주선");
    expect(await heard()).toEqual(["맞는 내역이 없어요"]);
    await field.fill("");
    expect(await heard()).toEqual(["내역 12건"]);
    await chip("식비").click();
    await chip("교통").click();
    expect(await heard()).toEqual(["내역 6건"]);
    await chip("전체").click();
    expect(await heard()).toEqual(["내역 12건"]);
    await page.close();
  });

  test("hear nothing about a list that starts out empty", async () => {
    const list = await openList("screens-list--nothing-found");
    await list.screen.getByRole("heading", { name: "맞는 내역이 없어요" }).waitFor();
    const heard = await listen(list);
    expect(await heard()).toEqual([]);
    await list.page.close();
  });
});

describe("the menu", () => {
  test("changes the order and hides the income", async () => {
    const { page, problems, screen, chip, shops } = await openList();
    const income = page.getByRole("menuitemcheckbox", { name: "수입" });
    await chip("보기 방식").click();
    await page.getByRole("menuitemradio", { name: "오래된 날짜부터" }).click();
    expect(await shops()).toEqual(EVERY_SHOP.toReversed());
    // It is still open, to change more than one thing.
    expect(await income.getAttribute("aria-checked")).toBe("true");
    await income.click();
    expect(await shops()).toEqual(EVERY_SHOP.filter((it) => it !== "12월 월급").toReversed());
    await page.keyboard.press("Escape");
    await income.waitFor({ state: "hidden" });

    // It counts together with the search.
    await screen.getByRole("searchbox").fill("월급");
    expect(await shops()).toEqual([]);
    expect(problems).toEqual([]);
    await page.close();
  });

  test.each([320, 390, 768])("fits on a screen of %ipx, and axe finds nothing", async (width) => {
    for (const story of [DEFAULT, "screens-list--long-english"]) {
      const { page, screen } = await openList(story, width);
      await screen.getByRole("button", { name: /보기 방식|View options/ }).click();
      const menu = page.getByRole("menu");
      await menu.waitFor();
      const { x, y, width: wide, height } = (await menu.boundingBox())!;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + wide).toBeLessThanOrEqual(width);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y + height).toBeLessThanOrEqual(844);
      expect(await menu.evaluate((it) => it.scrollWidth - it.clientWidth)).toBe(0);
      expect(await findViolations(page, "light")).toEqual([]);
      await page.close();
    }
  });
});

test("what the search field asks for is not cut off on a small phone", async () => {
  for (const story of [DEFAULT, "screens-list--long-english"]) {
    const { page, field } = await openList(story, 320);
    const [needed, room] = await field.evaluate((it: HTMLInputElement) => {
      const { font, paddingLeft, paddingRight, borderLeftWidth } = getComputedStyle(it);
      const context = document.createElement("canvas").getContext("2d")!;
      context.font = font;
      // Not `clientWidth`, from which Chromium takes the padding of a field already.
      const room =
        it.offsetWidth -
        parseFloat(paddingLeft) -
        parseFloat(paddingRight) -
        2 * parseFloat(borderLeftWidth);
      return [context.measureText(it.placeholder).width, room] as const;
    });
    expect(needed).toBeLessThanOrEqual(room);
    await page.close();
  }
});
