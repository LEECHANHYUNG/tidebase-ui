import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { vars } from "@tidebase-ui/tokens";
import { describe, expect, test } from "vitest";
import { dark, light } from "../src/semantic.ts";
import { contrast } from "./contrast.ts";

const css = readFileSync(
  createRequire(import.meta.url).resolve("@tidebase-ui/tokens/tokens.css"),
  "utf8",
);

test("the contrast is measured right", () => {
  expect(contrast("oklch(0 0 0)", "oklch(1 0 0)")).toBeCloseTo(21, 1);
  // #767676 on white is the well-known gray that just passes.
  expect(contrast("oklch(0.5681 0 0)", "oklch(1 0 0)")).toBeCloseTo(4.54, 1);
});

describe.each(Object.entries({ light, dark }))("the %s theme", (_name, { color }) => {
  const meanings = ["neutral", "brand", "danger"] as const;
  const states = ["default", "hover", "pressed"] as const;

  test.each(meanings.flatMap((meaning) => states.map((state) => [meaning, state] as const)))(
    "text on %s can be read in the %s state",
    (meaning, state) => {
      expect(contrast(color.text.onBold, color.bg[meaning].bold[state])).toBeGreaterThan(4.5);
      expect(
        contrast(color.text[meaning].default, color.bg[meaning].subtle[state]),
      ).toBeGreaterThan(4.5);
    },
  );

  // WCAG has no minimum here. The design gives 4.03 in light and 4.54 in dark.
  test("disabled text stays visible", () => {
    expect(contrast(color.text.disabled, color.bg.disabled)).toBeGreaterThan(3);
  });
});

test("tokens are CSS variables, and a resting state has no word of its own", () => {
  expect(vars.color.bg.brand.bold.hover).toBe("var(--tide-color-bg-brand-bold-hover)");
  expect(vars.color.bg.brand.bold.default).toBe("var(--tide-color-bg-brand-bold)");
  expect(vars.color.text.onBold).toBe("var(--tide-color-text-on-bold)");
  // @ts-expect-error There is no such strength.
  expect(vars.color.bg.brand.loud).toBeUndefined();
});

test("the CSS gives every token a value, and the dark theme every color and shadow", () => {
  const [root, inDark] = css.split('[data-theme="dark"]') as [string, string];
  const names = [...JSON.stringify(vars).matchAll(/var\((--tide-[a-z-]+)\)/g)].map(([, it]) => it!);
  const missing = (block: string) => names.filter((name) => !block.includes(`${name}: `));
  expect(new Set(names).size).toBe(names.length);
  expect(missing(root)).toEqual([]);
  expect(missing(inDark).filter((name) => /^--tide-(color|shadow)-/.test(name))).toEqual([]);
});
