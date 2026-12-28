/**
 * Lists everything in one theme of a sample screen that is too wide, is cut off, or lies over
 * something else. Runs in the browser, so it cannot use anything from outside of it. The screen
 * has to be scrolled to its end: only there do the tabs have a place of their own.
 */
export function findMisfits(screen: Element): string[] {
  const problems: string[] = [];
  const name = (it: Element) =>
    `<${it.localName}> "${(it.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40)}"`;
  // A fraction of a pixel is rounding.
  const overlap = (one: DOMRect, other: DOMRect) =>
    Math.min(one.right, other.right) - Math.max(one.left, other.left) > 0.5 &&
    Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 0.5;
  // What only screen readers get, and the parts of a drawing, may lie anywhere.
  const shows = (it: Element) =>
    it.checkVisibility() && getComputedStyle(it).clipPath === "none" && !it.closest("svg *");

  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > width) problems.push("the page scrolls sideways");

  const elements = [screen, ...screen.querySelectorAll("*")].filter(shows);
  for (const element of elements) {
    const { left, right } = element.getBoundingClientRect();
    if (left < -0.5 || right > width + 0.5) problems.push(`${name(element)} is off the screen`);
    // Neither this nor the text below may reach out of what is around it.
    const children = [...element.children].filter(shows);
    children.forEach((one, index) => {
      for (const other of children.slice(index + 1)) {
        if (overlap(one.getBoundingClientRect(), other.getBoundingClientRect())) {
          problems.push(`${name(one)} overlaps ${name(other)}`);
        }
      }
    });
  }

  const drawn: { of: Element; box: DOMRect }[] = [];
  const walker = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const parent = text.parentElement as Element;
    if (!text.textContent?.trim() || !shows(parent)) continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    for (const box of range.getClientRects()) drawn.push({ of: parent, box });
  }
  for (const it of screen.querySelectorAll("svg")) {
    drawn.push({ of: it, box: it.getBoundingClientRect() });
  }
  drawn.forEach(({ of, box }, index) => {
    for (let around = of; around !== screen; around = around.parentElement as Element) {
      // Text is higher than the box of an inline element with a small line height.
      if (getComputedStyle(around).display === "inline") continue;
      const outer = around.getBoundingClientRect();
      if (
        box.left < outer.left - 0.5 ||
        box.right > outer.right + 0.5 ||
        box.top < outer.top - 1 ||
        box.bottom > outer.bottom + 1
      ) {
        problems.push(`${name(of)} reaches out of ${name(around)}`);
        break;
      }
    }
    for (const other of drawn.slice(index + 1)) {
      if (overlap(box, other.box)) problems.push(`${name(of)} lies over ${name(other.of)}`);
    }
  });
  return problems;
}
