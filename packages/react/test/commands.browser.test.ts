import { afterEach, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import type { MediaSettings } from "./commands.ts";
import { container } from "./render.tsx";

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

// Browsers draw a button under the mouse in other colors. In high contrast mode, Firefox and
// Chromium change its border as well, and Firefox does so a moment after the button is there.
describe("the mouse", () => {
  const isAtRest = () => document.querySelector("[data-mouse-rest]:hover") !== null;
  /** As large as the page, so that there is no place on the page that misses it. */
  async function leaveMouseOnButton() {
    container.innerHTML = `<button style="position: fixed; inset: 0; width: 100%; height: 100%">`;
    const button = container.querySelector("button")!;
    await commands.holdMouse("button", true);
    await expect.poll(() => button.matches(":hover:active")).toBe(true);
    expect(isAtRest()).toBe(false);
    return button;
  }

  test("`releaseMouse` takes it off everything that a test draws", async () => {
    const button = await leaveMouseOnButton();
    await commands.releaseMouse();
    expect(button.matches(":hover")).toBe(false);
    expect(button.matches(":active")).toBe(false);
    expect(isAtRest()).toBe(true);
  });

  test.each(["first", "second"])("is not where an earlier test left it, %s test", async () => {
    expect(isAtRest()).toBe(true);
    await leaveMouseOnButton();
  });
});
