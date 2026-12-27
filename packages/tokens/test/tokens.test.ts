import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { vars } from "@tidebase-ui/tokens";
import { describe, expect, test } from "vitest";
import { dark, light } from "../src/semantic.ts";
import { contrast, isInSrgb } from "./contrast.ts";
import { exempt, pairs } from "./pairs.ts";

const css = readFileSync(
  createRequire(import.meta.url).resolve("@tidebase-ui/tokens/tokens.css"),
  "utf8",
);

interface Tree {
  [name: string]: string | Tree;
}

/** Every token of a tree with its full path. */
function walk(tree: Tree, path: string[] = []): { path: string[]; value: string }[] {
  return Object.entries(tree).flatMap(([name, value]) =>
    typeof value === "string" ? [{ path: [...path, name], value }] : walk(value, [...path, name]),
  );
}

/** Colors by a short name, such as `bg.card` or `bg.neutral.subtle.hover`. */
const byName = (tree: Tree) =>
  new Map(walk(tree).map(({ path, value }) => [path.join(".").replace(/\.default$/, ""), value]));

test("the contrast and the limits of sRGB are measured right", () => {
  expect(contrast("oklch(0 0 0)", "oklch(1 0 0)")).toBeCloseTo(21, 1);
  // #767676 on white is the well-known gray that just passes.
  expect(contrast("oklch(0.5681 0 0)", "oklch(1 0 0)")).toBeCloseTo(4.54, 1);
  expect(isInSrgb("oklch(1 0 0)")).toBe(true);
  // #ff0000, and the red of a P3 screen.
  expect(isInSrgb("oklch(0.62796 0.25768 29.234)")).toBe(true);
  expect(isInSrgb("oklch(0.64857 0.29947 28.958)")).toBe(false);
});

describe.each(Object.entries({ light, dark }))("the %s theme", (_name, theme) => {
  const colors = byName(theme.color);
  const read = (name: string) => {
    const color = colors.get(name);
    if (!color) throw new Error(`There is no color "${name}".`);
    return color;
  };

  test("everything can be told from what it lies on", () => {
    const tooFaint = Object.entries(pairs).flatMap(([name, { least, on }]) =>
      on
        .map((under) => ({ under, found: contrast(read(name), read(under)) }))
        .filter(({ found }) => found < least)
        .map(({ under, found }) => `${name} on ${under} is ${found.toFixed(2)}, not ${least}`),
    );
    expect(tooFaint).toEqual([]);
  });

  test("every color is checked above, or has a reason not to be", () => {
    const checked = new Set([
      ...Object.keys(exempt),
      ...Object.entries(pairs).flatMap(([name, { on }]) => (on.length > 0 ? [name] : [])),
    ]);
    const under = new Set(Object.values(pairs).flatMap(({ on }) => on));
    const left = [...colors.keys()].filter(
      (name) => !checked.has(name) && !(name.startsWith("bg.") && under.has(name)),
    );
    expect(left).toEqual([]);
    expect(Object.keys(exempt).filter((name) => !colors.has(name))).toEqual([]);
  });

  // WCAG has no minimum here. The design gives 4.03 in light and 4.54 in dark.
  test("disabled text stays visible", () => {
    expect(contrast(read("text.disabled"), read("bg.disabled"))).toBeGreaterThan(3);
  });

  test("every screen can show every color", () => {
    expect([...colors].filter(([, color]) => !isInSrgb(color))).toEqual([]);
  });
});

describe("names", () => {
  const states = ["default", "hover", "pressed", "selected", "disabled"];
  const nameOf = (variable: string) => variable.slice("var(".length, -1);
  const names = walk(vars as unknown as Tree).map(({ value }) => nameOf(value));

  test("tokens are CSS variables, and a resting state has no word of its own", () => {
    expect(vars.color.bg.brand.bold.hover).toBe("var(--tide-color-bg-brand-bold-hover)");
    expect(vars.color.bg.brand.bold.default).toBe("var(--tide-color-bg-brand-bold)");
    expect(vars.color.text.onBold.default).toBe("var(--tide-color-text-on-bold)");
    expect(vars.color.category[1].default).toBe("var(--tide-color-category-1)");
  });

  // `bg.card` could not become `{ default, hover }`, and `text.brand.default.hover` would
  // rename `--tide-color-text-brand`. See `colors` in semantic.ts, which the types check.
  test("a color ends in a state and has no other, so a new state changes no name", () => {
    const wrong = walk(vars.color as unknown as Tree)
      .map(({ path }) => path)
      .filter((path) => path.findIndex((word) => states.includes(word)) !== path.length - 1);
    expect(wrong).toEqual([]);
  });

  // `vitest -u` writes the list again. Read what changes: a new line is fine, but a line
  // that disappears breaks the CSS of a product.
  test("no name changes by accident", async () => {
    expect(new Set(names).size).toBe(names.length);
    await expect(`${names.sort().join("\n")}\n`).toMatchFileSnapshot("names.txt");
  });
});

test("the CSS gives every token a value, and each theme every color and shadow", () => {
  /** Selector and content of every rule, without the layer and the media queries around it. */
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].map(([, selector, content]) => ({
    selector: selector!.trim(),
    names: new Set([...content!.matchAll(/(--tide-[\w-]+): [^;]/g)].map(([, name]) => name)),
  }));
  const [fixed, inLight, inDark, inSystem, ...others] = rules;
  expect(others).toEqual([]);
  expect(fixed!.selector).toBe(":root");
  expect(inLight!.selector).toMatch(/^:root,/);
  expect(inDark!.selector).toBe('[data-theme="dark"]');
  expect(inSystem!.selector).toBe('[data-theme="system"]');

  const all = walk(vars as unknown as Tree).map(({ value }) => value.slice("var(".length, -1));
  const isThemed = (name: string) => /^--tide-(color|shadow)-/.test(name);
  expect(fixed!.names).toEqual(new Set(all.filter((name) => !isThemed(name))));
  for (const theme of [inLight, inDark, inSystem]) {
    expect(theme!.names).toEqual(new Set(all.filter(isThemed)));
  }
});
