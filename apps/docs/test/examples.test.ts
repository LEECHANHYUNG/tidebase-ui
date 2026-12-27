import type { Page } from "playwright";
import { describe, expect, inject, test } from "vitest";
import { type ExampleName, examples } from "../examples";
import { DESKTOP, holdStill, open, useBrowser } from "./open";

const url = inject("url");
const names = Object.keys(examples) as ExampleName[];
const articles = [...new Set(names.map((name) => name.split("/")[0]!))];

useBrowser();

/**
 * Puts an example into the same frame on both pages: 600px wide, on the same background,
 * and without the text styles that a page hands down to everything on it.
 */
const frame = (page: Page, name: string) =>
  page.locator(`[data-example="${name}"]`).evaluate(async (example) => {
    for (const last of document.querySelectorAll("[data-example]")) last.removeAttribute("style");
    (example as HTMLElement).style.cssText =
      "all: initial; display: block; position: fixed; inset: 0 auto auto 0; z-index: 9999; width: 600px; padding: 40px; background: var(--tide-color-bg-page); color: var(--tide-color-text-neutral); font-family: var(--tide-font-family)";
    // Text that gets another font here starts to load it only once it is laid out.
    example.getBoundingClientRect();
    await document.fonts.ready;
  });

type Look = Record<string, string>;

/** The computed style of everything in the example, with `::before` and `::after`. */
const looksOf = (page: Page, name: string) =>
  page.locator(`[data-example="${name}"]`).evaluate((example) => {
    const looks: Record<string, Look> = {};
    // Nothing ever draws a hidden field, so what it inherits says nothing about the look.
    [...example.querySelectorAll("*:not([type=hidden], [hidden] *)")].forEach((element, index) => {
      for (const part of ["", "::before", "::after"]) {
        const style = getComputedStyle(element, part);
        // Custom properties are names for values. They matter where a property uses them.
        const properties = [...style].filter((it) => !it.startsWith("--"));
        looks[`${index} <${element.localName}>${part}`] = Object.fromEntries(
          properties.map((it) => [it, style.getPropertyValue(it)]),
        );
      }
    });
    return looks;
  });

/** Tailwind sets these on every tag. They change nothing where the reason to do so is 0. */
function isWithoutEffect(property: string, look: Look): boolean {
  const border = /^(border-[\w-]+)-(color|style)$/.exec(property);
  if (border) return look[`${border[1]}-width`] === "0px";
  const space = Object.entries(look).filter(([name]) =>
    /^(padding|border)-(top|right|bottom|left)(-width)?$/.test(name),
  );
  if (property === "box-sizing") return space.every(([, value]) => value === "0px");
  // Only for a tag in a line of text. The size and the picture show if that were the case.
  return property === "vertical-align" && look.display !== "inline";
}

function differences(one: Record<string, Look>, other: Record<string, Look>) {
  expect(Object.keys(one)).toEqual(Object.keys(other));
  return Object.entries(one).flatMap(([id, look]) =>
    Object.entries(look)
      .filter(([property, value]) => other[id]![property] !== value)
      .filter(
        ([property]) => !(isWithoutEffect(property, look) && isWithoutEffect(property, other[id]!)),
      )
      .map(([property, value]) => `${id} ${property}: ${value} / ${other[id]![property]}`),
  );
}

const pictureOf = async (page: Page, name: string) =>
  (await page.locator(`[data-example="${name}"]`).screenshot()).toString("base64");

/** The largest difference between two pixels in the same place, from 0 to 255. */
async function compare(one: Page, other: Page, name: string) {
  const pictures = await Promise.all([pictureOf(one, name), pictureOf(other, name)]);
  return one.evaluate(async (pictures) => {
    const [a, b] = await Promise.all(
      pictures.map(async (picture) => {
        const image = new Image();
        image.src = `data:image/png;base64,${picture}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        Object.assign(canvas, { width: image.width, height: image.height });
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, image.width, image.height);
      }),
    );
    if (a!.width !== b!.width || a!.height !== b!.height) return 255;
    return a!.data.reduce((most, it, index) => Math.max(most, Math.abs(it - b!.data[index]!)), 0);
  }, pictures);
}

describe.each(["light", "dark"] as const)("%s", (colorScheme) => {
  test.each(articles)("examples of %s look the same with only styles.css", async (article) => {
    const options = { viewport: DESKTOP, colorScheme };
    const [inArticle, plain] = await Promise.all([
      open(`${url}/${article}`, options),
      open(`${url}/checks/examples`, options),
    ]);
    const found: string[] = [];
    const own = names.filter((name) => name.startsWith(`${article}/`));
    for (const name of own) {
      for (const { page } of [inArticle, plain]) {
        await frame(page, name);
        await holdStill(page);
      }
      const problems = differences(
        await looksOf(inArticle.page, name),
        await looksOf(plain.page, name),
      );
      found.push(...problems.map((it) => `${name} ${it}`));
      const difference = await compare(inArticle.page, plain.page, name);
      if (difference > 0) found.push(`${name}: pixels differ by up to ${difference}`);
    }
    expect(found).toEqual([]);
    await Promise.all([inArticle.close(), plain.close()]);
  });

  test("the comparison notices a style that gets in", async () => {
    const options = { viewport: DESKTOP, colorScheme };
    const [changed, plain] = await Promise.all([
      open(`${url}/button`, options),
      open(`${url}/checks/examples`, options),
    ]);
    // What a reset outside of a layer does.
    await changed.page.addStyleTag({
      content: "button { background: none; padding: 0; transition: none }",
    });
    for (const { page } of [changed, plain]) await frame(page, "button/looks");
    const found = differences(
      await looksOf(changed.page, "button/looks"),
      await looksOf(plain.page, "button/looks"),
    ).join("\n");
    expect(found).toContain("0 <button> background-color: rgba(0, 0, 0, 0)");
    expect(found).toContain("0 <button> padding-left: 0px / 24px");
    expect(await compare(changed.page, plain.page, "button/looks")).toBeGreaterThan(100);
    await Promise.all([changed.close(), plain.close()]);
  });
});
