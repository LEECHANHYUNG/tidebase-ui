import { afterEach, expect, test } from "vitest";
import { commands } from "vitest/browser";
import type { MediaSettings } from "./commands.ts";

const usual = {
  colorScheme: "light",
  forcedColors: "none",
  reducedMotion: "no-preference",
} as const;
afterEach(() => commands.emulateMedia(usual));

// A test that compares too early fails now and then, or passes without having seen the setting.
test.each<[query: string, on: MediaSettings]>([
  ["(prefers-color-scheme: dark)", { colorScheme: "dark" }],
  ["(forced-colors: active)", { forcedColors: "active" }],
  ["(prefers-reduced-motion: reduce)", { reducedMotion: "reduce" }],
])("%s has changed by the time `emulateMedia` is done", async (query, on) => {
  const matches = () => matchMedia(query).matches;
  expect(matches()).toBe(false);
  await commands.emulateMedia(on);
  expect(matches()).toBe(true);
  await commands.emulateMedia(usual);
  expect(matches()).toBe(false);
});
