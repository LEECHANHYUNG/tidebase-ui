import type { ReactNode } from "react";
import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// The letters must not depend on which fonts a computer has.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { render } from "./render.tsx";

const FONT = '"Pretendard Variable"';

/**
 * Compares what `ui` looks like in both themes with the pictures in __screenshots__.
 * `prepare` brings it into the state to show, and has to check that it got there.
 */
export function picture(name: string, ui: ReactNode, prepare?: () => Promise<void>): void {
  test.for(["light", "dark"])(`${name}, %s`, async (theme, { task }) => {
    // The same as Vitest makes of a name with spaces.
    const id = `${name}-${theme}`.replaceAll(" ", "-");
    // vitest.visual.config.ts looks for a stored picture that no test said this of.
    task.meta.picture = id;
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
    await loadFont(frame.element().textContent);
    await prepare?.();
    await expect(frame).toMatchScreenshot(id);
  });
}

/** Until a part of the font has arrived, its letters are drawn with another one. */
async function loadFont(text: string): Promise<void> {
  if (!text) return;
  const faces = await document.fonts.load(`17px ${FONT}`, text);
  expect(faces.length).toBeGreaterThan(0);
  await document.fonts.ready;
}

afterEach(() => {
  delete document.documentElement.dataset.theme;
});
