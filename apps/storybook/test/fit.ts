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
  const isInside = (inner: DOMRect, outer: DOMRect) =>
    inner.left >= outer.left - 0.5 &&
    inner.right <= outer.right + 0.5 &&
    inner.top >= outer.top - 1 &&
    inner.bottom <= outer.bottom + 1;
  /** Where the text of a field goes. */
  const roomForText = (field: Element) => {
    const { left, right, top, bottom } = field.getBoundingClientRect();
    const style = getComputedStyle(field);
    const [start, end, above, below] = (["Left", "Right", "Top", "Bottom"] as const).map(
      (side) => parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`]),
    ) as [number, number, number, number];
    return new DOMRect(
      left + start,
      top + above,
      right - end - left - start,
      bottom - below - top - above,
    );
  };
  // An icon or a currency lies on top of its field, and lets every press through to it.
  const isPartOf = (it: Element, field: Element) =>
    field.matches("input, textarea") && getComputedStyle(it).pointerEvents === "none";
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
      const box = one.getBoundingClientRect();
      for (const other of children.slice(index + 1)) {
        const otherBox = other.getBoundingClientRect();
        if (!overlap(box, otherBox)) continue;
        if (!isPartOf(other, one)) {
          problems.push(`${name(one)} overlaps ${name(other)}`);
        } else if (!isInside(otherBox, box)) {
          problems.push(`${name(other)} covers the edge of ${name(one)}`);
        } else if (overlap(otherBox, roomForText(one))) {
          problems.push(`${name(other)} covers the text of ${name(one)}`);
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
    // The mark of a chip that is off is there, but not drawn.
    if (shows(it)) drawn.push({ of: it, box: it.getBoundingClientRect() });
  }
  drawn.forEach(({ of, box }, index) => {
    for (let around = of; around !== screen; around = around.parentElement as Element) {
      // Text is higher than the box of an inline element with a small line height.
      if (getComputedStyle(around).display === "inline") continue;
      const outer = around.getBoundingClientRect();
      if (!isInside(box, outer)) {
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
