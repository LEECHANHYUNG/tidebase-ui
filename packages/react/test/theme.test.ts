import { createHash } from "node:crypto";
import { themeScript, themeScriptHash, toTheme } from "@tidebase-ui/react";
import { expect, test } from "vitest";

test("the hash belongs to the script", () => {
  const hash = createHash("sha256").update(themeScript, "utf8").digest("base64");
  expect(themeScriptHash).toBe(`sha256-${hash}`);
});

test("HTML leaves the script as it is, so the hash holds", () => {
  expect(themeScript).not.toMatch(/[<\r\n]/);
});

test.each([
  ["light", "light"],
  ["dark", "dark"],
  ["system", "system"],
  [undefined, "system"],
  ["", "system"],
  ["Dark", "system"],
  ["dark ", "system"],
  ['"><script>alert(1)</script>', "system"],
  ["constructor", "system"],
])("a cookie with %j is %s", (value, theme) => {
  expect(toTheme(value)).toBe(theme);
});
