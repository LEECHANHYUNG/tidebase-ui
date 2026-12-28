import type { Page } from "playwright";
import { describe, expect, test } from "vitest";
import { findMisfits } from "./fit";
import { findViolations, inTheme, openStories, screens, type Theme, themes } from "./open-stories";

const { open, openAll } = openStories();

/** Scrolls until the end of the screen is at the bottom of the browser, and looks at it there. */
async function findMisfitsAtTheEnd(page: Page, theme: Theme) {
  const screen = inTheme(page, theme).locator("[data-screen]");
  // Not `scrollIntoView`, which stops earlier: the page keeps room for the tabs.
  await screen.evaluate((it) =>
    scrollTo(0, scrollY + it.getBoundingClientRect().bottom - innerHeight),
  );
  return screen.evaluate(findMisfits);
}

test("the stories of the summary are there", () => {
  expect(screens).toEqual(
    expect.arrayContaining(
      ["default", "loading", "large-amounts", "over-budget", "nothing-spent", "long-english"].map(
        (it) => `screens-summary--${it}`,
      ),
    ),
  );
});

describe.concurrent.each([320, 390, 768])("%ipx wide", (width) => {
  test.each(screens)("%s: nothing is too wide, cut off or covered", async (story) => {
    const { page, problems } = await open(story, width);
    // What the design is measured with. Another font is narrower or wider.
    expect(await page.evaluate(() => document.fonts.check('17px "Pretendard Variable"'))).toBe(
      true,
    );
    for (const theme of themes) {
      const screen = inTheme(page, theme).locator("[data-screen]");
      expect((await screen.boundingBox())?.width).toBe(width);
      expect(await findMisfitsAtTheEnd(page, theme)).toEqual([]);
      const tabs = (await screen.getByRole("navigation").boundingBox())!;
      // A browser scrolls by whole pixels, and a line of text can end at half of one.
      expect(Math.abs(tabs.y + tabs.height - 844)).toBeLessThanOrEqual(0.5);
      expect(await findViolations(page, theme)).toEqual([]);
    }
    expect(problems).toEqual([]);
    await page.close();
  });
});

test.concurrent.each(screens)("%s: text of twice the size fits on a small phone", async (story) => {
  const { page } = await open(story, 320);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  for (const theme of themes) expect(await findMisfitsAtTheEnd(page, theme)).toEqual([]);
  await page.close();
});

// Each breaks the screen in one way, to see that the test above would notice.
test.concurrent.each([
  ["an amount in one line that is too long", "p { width: 100px }", /reaches out of <p>/],
  ["something wider than the screen", "ul { width: 500px }", /scrolls sideways/],
  ["a card that is too low", "[data-screen] h2 { height: 5px }", /reaches out of <h2>/],
  ["rows on top of each other", "li + li { margin-top: -20px }", /<li>.* overlaps <li>/],
  [
    "days on top of each other",
    "[aria-hidden] > span { left: 0 }",
    /"7일" lies over <span> "14일"/,
  ],
  ["tabs that take no room", "nav { margin-top: -90px !important }", /overlaps <nav>/],
])("the test notices %s", async (_name, css, problem) => {
  const { page } = await open("screens-summary--default");
  expect(await findMisfitsAtTheEnd(page, "light")).toEqual([]);
  await page.addStyleTag({ content: css });
  expect((await findMisfitsAtTheEnd(page, "light")).join("\n")).toMatch(problem);
  await page.close();
});

// What the sample screens are made of, and nothing is wrong with it.
const controls = [
  "textfield--start-icon",
  "textfield--disabled",
  "amountfield--currencies",
  "amountfield--small-screen",
  "filterchips--playground",
  "filterchips--with-icons",
];
test.concurrent.each(controls)("%s: the test finds nothing wrong", async (story) => {
  const { page } = await open(story);
  for (const theme of themes) expect(await inTheme(page, theme).evaluate(findMisfits)).toEqual([]);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  for (const theme of themes) expect(await inTheme(page, theme).evaluate(findMisfits)).toEqual([]);
  await page.close();
});

test.concurrent.each([
  [
    "an icon on top of what is typed",
    "textfield--start-icon",
    "input { padding-inline-start: 18px !important }",
    /<span> "" covers the text of <input>/,
  ],
  [
    "a currency on top of the amount",
    "amountfield--small-screen",
    "input { padding-inline-end: 18px !important }",
    /<span> "원" covers the text of <input>/,
  ],
  [
    "an icon that sticks out of its field",
    "textfield--start-icon",
    "input + span { inset-inline-start: -10px !important }",
    /<span> "" covers the edge of <input>/,
  ],
  [
    "a field on top of another",
    "textfield--start-icon",
    "span:has(> input) + span { margin-top: -30px }",
    /overlaps/,
  ],
  [
    "something to press on top of a field",
    "textfield--start-icon",
    "input + span { pointer-events: auto !important }",
    /<input> "" overlaps <span>/,
  ],
  [
    "an icon that is larger than its chip",
    "filterchips--with-icons",
    "button svg { height: 60px !important }",
    /<svg> "" reaches out of/,
  ],
])("the test notices %s", async (_name, story, css, problem) => {
  const { page } = await open(story);
  await page.addStyleTag({ content: css });
  expect((await inTheme(page, "light").evaluate(findMisfits)).join("\n")).toMatch(problem);
  await page.close();
});

test("another story has the same font before a screen and after it", async () => {
  /** Every font is wide or narrow in its own way. */
  const widthInItsFont = async (page: Page) => {
    const story = page.frameLocator("#storybook-preview-iframe");
    const button = story.getByRole("region", { name: "light" }).getByRole("button").first();
    await button.waitFor();
    return button.evaluate(async (it) => {
      const text = "저장 12,345원";
      const { font } = getComputedStyle(it);
      await document.fonts.load(font, text);
      const context = document.createElement("canvas").getContext("2d")!;
      context.font = font;
      return context.measureText(text).width;
    });
  };
  const first = await openAll("button--playground");
  const page = await openAll("screens-summary--default");
  await page.frameLocator("#storybook-preview-iframe").locator("[data-screen]").last().waitFor();
  // In the sidebar, which changes the story without loading the page again.
  await page.getByText("Button", { exact: true }).click();
  await page.getByText("Playground", { exact: true }).click();
  expect(await widthInItsFont(page)).toBe(await widthInItsFont(first));
  await Promise.all([first.close(), page.close()]);
});

const read = async (page: Page) =>
  (await inTheme(page, "light").locator("[data-screen]").innerText()).replace(/\s+/g, " ");

test("the sums are those of the design", async () => {
  const { page } = await open("screens-summary--default");
  const text = await read(page);
  expect(text).toContain("이번 달 쓴 돈 1,184,300원");
  expect(text).toContain("남은 예산 315,700원 한 달 예산 1,500,000원");
  expect(text).toContain("남은 6일 동안 하루에 52,616원까지 쓸 수 있어요");
  // Rounded each by itself they would add up to 101.
  expect(text.match(/\d+(?=%)/g)).toEqual(["41", "23", "14", "12", "10"]);
  const meter = inTheme(page, "light").getByRole("meter", { name: "예산에서 쓴 비율" });
  expect(await meter.getAttribute("aria-valuetext")).toBe("79%");
  await page.close();
});

test("a budget that is overspent says by how much", async () => {
  const { page } = await open("screens-summary--over-budget");
  const text = await read(page);
  expect(text).toContain("이번 달 쓴 돈 1,184,300원");
  expect(text).toContain("남은 예산 0원 한 달 예산 1,000,000원");
  expect(text).toContain("예산보다 184,300원 더 썼어요");
  expect(text).not.toMatch(/[-−]\d|쓸 수 있어요/);
  await page.close();
});

test("a month without expenses has a share of 0% for every category", async () => {
  const { page } = await open("screens-summary--nothing-spent");
  const text = await read(page);
  expect(text).toContain("이번 달 쓴 돈 0원");
  expect(text).not.toContain("NaN");
  expect(text.match(/\d+(?=%)/g)).toEqual(["0", "0", "0", "0", "0"]);
  await page.close();
});

test("while the amounts load, everything is where it will be", async () => {
  const boxes = async (story: string, width: number) => {
    const { page } = await open(story, width);
    const text = await read(page);
    const places = await inTheme(page, "light")
      .locator("h1, h2, dt, li, nav")
      .evaluateAll((all) =>
        all.map((it) => {
          const { x, y, height } = it.getBoundingClientRect();
          return [it.localName, ...[x, y + scrollY, height].map(Math.round)].join(" ");
        }),
      );
    await page.close();
    return { text, places };
  };
  for (const width of [320, 390, 768]) {
    const loading = await boxes("screens-summary--loading", width);
    const loaded = await boxes("screens-summary--default", width);
    expect(loading.text).toContain("불러오는 중");
    expect(loading.text).not.toMatch(/\d원|%/);
    expect(loading.places).toEqual(loaded.places);
  }
});
