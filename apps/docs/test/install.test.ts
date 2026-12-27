import { expect, inject, test } from "vitest";
import { open, useBrowser } from "./open";

const url = inject("url");
const path = `${url}/checks/install`;

useBrowser();

test("a server component draws the button, without a word from the browser", async () => {
  const html = await (await fetch(path)).text();
  expect(html).toMatch(/<button[^>]*class="button_root/);
  expect(html).toContain("처리 중");
  expect(html).not.toContain("In progress");
  const { problems, close } = await open(path);
  expect(problems).toEqual([]);
  await close();
});

test("only the parts of the font that the page needs arrive", async () => {
  const { page, close } = await open("about:blank");
  const fonts: string[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "font") fonts.push(response.url());
  });
  await page.goto(path, { waitUntil: "networkidle" });
  expect(
    await page.evaluate(() => document.fonts.check('16px "Pretendard Variable"', "저장")),
  ).toBe(true);
  expect(fonts.length).toBeGreaterThan(0);
  // The whole font has 92 parts.
  expect(fonts.length).toBeLessThan(30);
  await close();
});

test("a reset in its layer leaves the button alone, and one outside of a layer breaks it", async () => {
  const { page, close } = await open(path);
  const look = () =>
    page.getByRole("button", { name: "취소" }).evaluate((element) => {
      const { backgroundColor, paddingInlineStart } = getComputedStyle(element);
      return { background: backgroundColor, padding: paddingInlineStart };
    });
  const before = await look();
  expect(before.padding).toBe("24px");
  expect(before.background).not.toBe("rgba(0, 0, 0, 0)");
  const reset = "button { padding: 0; background: none; transition: none }";
  await page.addStyleTag({ content: `@layer tidebase.reset { ${reset} }` });
  expect(await look()).toEqual(before);
  await page.addStyleTag({ content: reset });
  expect(await look()).toEqual({ background: "rgba(0, 0, 0, 0)", padding: "0px" });
  await close();
});

test("a class of Tailwind can put space around a button", async () => {
  const { page, close } = await open(`${url}/button`);
  // This class is in the CSS of the site already, because Fumadocs uses it.
  const margin = await page
    .locator('[data-example="button/looks"] button')
    .first()
    .evaluate((it) => {
      it.classList.add("mt-2");
      return getComputedStyle(it).marginTop;
    });
  expect(margin).toBe("8px");
  await close();
});
