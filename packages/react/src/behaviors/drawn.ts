/** The parent in what is drawn: out of a shadow root to its host, and into a slot. */
export function drawnParent(element: Element): Element | null {
  if (element.assignedSlot) return element.assignedSlot;
  return element.parentElement ?? (element.getRootNode() as Partial<ShadowRoot>).host ?? null;
}

/** The outermost thing that is not on the screen, of the element and what is around it. */
export function findHidden(element: Element | null): Element | undefined {
  let hidden: Element | undefined;
  for (let it = element; it; it = drawnParent(it)) {
    const { display, contentVisibility } = getComputedStyle(it);
    // These can be seen, but not what they hold.
    if (contentVisibility === "hidden" || it.matches("details:not([open])")) hidden = it;
    if (it.checkVisibility()) break;
    // It has no box of its own, also while what it holds can be seen.
    if (display !== "contents") hidden = it;
  }
  return hidden;
}

/** Runs it at once if the element is on the screen, and else as soon as it is. */
export function whenDrawn(element: Element, run: () => void): () => void {
  let stop = () => {};
  const wait = () => {
    const hidden = findHidden(element);
    if (!hidden) return run();
    const look = () => {
      if (findHidden(element) === hidden) return;
      stop();
      wait();
    };
    // It gets a size when it shows. The element itself may never have one.
    const observer = new ResizeObserver(look);
    observer.observe(hidden);
    // Unless its size is fixed, or it has no box even then.
    const changes = new MutationObserver(look);
    for (let it: Element | null = element; it; it = drawnParent(it)) {
      changes.observe(it, { attributes: true });
    }
    stop = () => {
      observer.disconnect();
      changes.disconnect();
    };
  };
  wait();
  return () => stop();
}

/** Changes inline styles. The returned function brings back those that nobody has changed since. */
export function override(element: HTMLElement, styles: Record<string, string>): () => void {
  const { style } = element;
  const changed = Object.entries(styles).map(([name, value]) => {
    const before = [style.getPropertyValue(name), style.getPropertyPriority(name)] as const;
    style.setProperty(name, value);
    return { name, before, written: style.getPropertyValue(name) };
  });
  return () => {
    for (const { name, before, written } of changed) {
      if (style.getPropertyValue(name) === written) style.setProperty(name, ...before);
    }
    if (element.getAttribute("style") === "") element.removeAttribute("style");
  };
}

/** What `display` is of the element and of everything around it. */
export function displaysAround(element: Element): Map<Element, string> {
  const displays = new Map<Element, string>();
  for (let it: Element | null = element; it; it = drawnParent(it)) {
    displays.set(it, getComputedStyle(it).display);
  }
  return displays;
}

/** Shows what is around the element, as it was when it could be seen. Returns the way back. */
export function showAround(element: Element, seen?: Map<Element, string>): () => void {
  const undo: (() => void)[] = [];
  for (const [it, display] of displaysAround(element)) {
    const before = seen?.get(it) ?? "block";
    if (display !== "none" || before === "none") continue;
    undo.push(override(it as HTMLElement, { display: before }));
  }
  return () => {
    for (const it of undo) it();
  };
}

export const isSeen = (element: Element) => element.checkVisibility({ visibilityProperty: true });
