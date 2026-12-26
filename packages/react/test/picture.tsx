import type { ReactNode } from "react";
import { afterAll, afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// The letters must not depend on which fonts a computer has.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { render } from "./render.tsx";

declare global {
  interface ImportMeta {
    /** Vite replaces it with the files that match. */
    glob: (pattern: string) => Record<string, unknown>;
  }
}

const FONT = '"Pretendard Variable"';
const taken: string[] = [];

/**
 * Compares what `ui` looks like in both themes with the pictures in __screenshots__.
 * `prepare` brings it into the state to show, and has to check that it got there.
 */
export function picture(name: string, ui: ReactNode, prepare?: () => Promise<void>): void {
  test.each(["light", "dark"])(`${name}, %s`, async (theme) => {
    // The same as Vitest makes of a name with spaces.
    const id = `${name}-${theme}`.replaceAll(" ", "-");
    taken.push(id);
    document.documentElement.dataset.theme = theme;
    render(
      <main
        data-testid="picture"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 12,
          boxSizing: "border-box",
          width: "fit-content",
          maxWidth: "100%",
          padding: 16,
          fontFamily: FONT,
          background: "var(--tide-color-bg-page)",
          color: "var(--tide-color-text-neutral)",
        }}
      >
        {ui}
      </main>,
    );
    const frame = page.getByTestId("picture");
    await expect.element(frame).toBeVisible();
    await loadFont(frame.element());
    if (prepare) {
      await prepare();
      // It may have brought up letters that were not there before, such as those of an error.
      await loadFont(frame.element());
    }
    await expect(frame).toMatchScreenshot(id);
  });
}

/** Until a part of the font has arrived, its letters are drawn with another one. */
async function loadFont(frame: Element): Promise<void> {
  // What is in a field is not part of the text of the page.
  const fields = frame.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
  const inside = [...fields].map((field) => field.value + field.placeholder);
  const text = [frame.textContent, ...inside].join("");
  if (!text) return;
  const faces = await document.fonts.load(`17px ${FONT}`, text);
  expect(faces.length).toBeGreaterThan(0);
  await document.fonts.ready;
}

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

// A picture that nothing compares any more would hide that a component changed: a new one
// under another name needs no approval, while deleting the old one does.
afterAll(() => {
  const file = expect.getState().testPath!.split("/").at(-1)!;
  const stored = Object.keys(import.meta.glob("./__screenshots__/**/*.png"))
    .filter((path) => path.split("/").at(-2) === file)
    .map((path) => path.split("/").at(-1)!.replace("-chromium-linux.png", ""));
  const unused = stored.filter((name) => !taken.includes(name));
  expect(unused, `Delete these pictures of ${file}. No test takes them.`).toEqual([]);
});
