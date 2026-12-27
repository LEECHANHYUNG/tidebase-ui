import type { ReactNode } from "react";
import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
// The letters must not depend on which fonts a computer has.
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { render } from "./render.tsx";

const FONT = "Pretendard Variable";

/**
 * Compares what `ui` looks like in both themes with the pictures in __screenshots__.
 * `prepare` brings it into the state to show, and has to check that it got there.
 * The picture is as small as `ui`, or the whole screen when something is open above it.
 */
export function picture(name: string, ui: ReactNode, prepare?: () => Promise<void>): void {
  test.for(["light", "dark"])(`${name}, %s`, async (theme, { task }) => {
    // The same as Vitest makes of a name with spaces.
    const id = `${name}-${theme}`.replaceAll(" ", "-");
    // vitest.visual.config.ts looks for a stored picture that no test said this of.
    task.meta.picture = id;
    document.documentElement.dataset.theme = theme;
    await compare(id, ui, prepare);
  });
}

/** Apart from `picture`, so that picture.browser.test.tsx can look at what it does. */
export async function compare(id: string, ui: ReactNode, prepare?: () => Promise<void>) {
  render(
    <>
      <div data-testid="screen" style={{ position: "fixed", inset: 0, zIndex: -1 }} />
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
          fontFamily: `"${FONT}"`,
          background: "var(--tide-color-bg-page)",
          color: "var(--tide-color-text-neutral)",
        }}
      >
        {ui}
      </main>
    </>,
  );
  const [frame, screen] = [page.getByTestId("picture"), page.getByTestId("screen")];
  await expect.element(frame).toBeVisible();
  await loadFont();
  await prepare?.();
  if (await fits(frame.element(), screen.element())) {
    await expect(frame).toMatchScreenshot(id);
    return;
  }
  // Not before: the last pixels of a frame with a broken width let through what is behind.
  document.body.style.background = "var(--tide-color-bg-page)";
  await expect(screen).toMatchScreenshot(id);
}

/**
 * Until a part of the font has arrived, its letters are drawn with another one. All parts,
 * because `prepare` may type or open something, and a field does not tell its letters as text.
 */
async function loadFont(): Promise<void> {
  // Firefox keeps the quotes.
  const faces = [...document.fonts].filter(({ family }) => family.replaceAll('"', "") === FONT);
  expect(faces.length).toBeGreaterThan(0);
  await Promise.all(faces.map((face) => face.load()));
  await document.fonts.ready;
}

/** Whether `frame` holds everything there is to see. If not, `screen` has to. */
async function fits(frame: Element, screen: Element): Promise<boolean> {
  const others = [...document.body.querySelectorAll("*")].filter(
    (element) =>
      element !== screen &&
      !element.contains(frame) &&
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  );
  const boxes = await findVisibleBoxes([frame, ...others]);
  const outside = (area: Element) => {
    const { left, top, right, bottom } = area.getBoundingClientRect();
    // Half a pixel, because sizes are rounded.
    return boxes.filter(
      (it) =>
        it.left < left - 0.5 ||
        it.top < top - 0.5 ||
        it.right > right + 0.5 ||
        it.bottom > bottom + 0.5,
    );
  };
  // Something that floats may have a shadow that reaches further than its box.
  const isOpen = document.querySelector(":popover-open, :modal") !== null;
  if (!isOpen && outside(frame).length === 0) return true;
  expect(outside(screen), "It does not fit on the screen, so the picture would cut it off").toEqual(
    [],
  );
  return false;
}

/** Where elements show. What is scrolled away inside of another element does not count. */
async function findVisibleBoxes(elements: Element[]): Promise<DOMRectReadOnly[]> {
  const entries = await new Promise<IntersectionObserverEntry[]>((resolve) => {
    const observer = new IntersectionObserver(
      (all) => {
        observer.disconnect();
        resolve(all);
      },
      // Far around the screen, to notice what is not on it.
      { root: document, rootMargin: "10000px" },
    );
    for (const element of elements) observer.observe(element);
  });
  // Words for screen readers only are in a box of one pixel.
  return entries
    .map(({ intersectionRect }) => intersectionRect)
    .filter(({ width, height }) => width > 0 && height > 0 && (width > 1 || height > 1));
}

afterEach(() => {
  delete document.documentElement.dataset.theme;
  document.body.style.background = "";
});
