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

/** What the element and everything around it are like while it can be seen. */
export type Looks = Map<Element, { display: string; written: string }>;

/** All that the product can write on it to hide it. The rest comes from this package. */
const writtenOn = (element: Element) =>
  [...element.attributes]
    .filter(({ name }) => !name.startsWith("aria-"))
    .map(({ name, value }) => `${name}=${value}`)
    .join();

export function looksAround(element: Element): Looks {
  const looks: Looks = new Map();
  for (let it: Element | null = element; it; it = drawnParent(it)) {
    looks.set(it, { display: getComputedStyle(it).display, written: writtenOn(it) });
  }
  return looks;
}

/**
 * A row can show its buttons only while the mouse or focus is in it. Then they are gone without
 * anything new on what hides them. Else the product has done that, as with another tab.
 */
export function isOnlyLeft(element: Element, seen: Looks): boolean {
  let hidden = findHidden(element);
  if (!hidden) {
    for (let it: Element | null = element; it; it = drawnParent(it)) {
      if (getComputedStyle(it).visibility === "visible") break;
      hidden = it;
    }
  }
  return hidden !== undefined && seen.get(hidden)?.written === writtenOn(hidden);
}

/** Shows what is around the element, as it was when it could be seen. Returns the way back. */
export function showAround(element: Element, seen: Looks): () => void {
  const undo: (() => void)[] = [];
  for (let it: Element | null = element; it; it = drawnParent(it)) {
    const { display } = seen.get(it) ?? {};
    if (!display || display === "none" || getComputedStyle(it).display !== "none") continue;
    undo.push(override(it as HTMLElement, { display }));
  }
  return () => {
    for (const it of undo) it();
  };
}

export const isSeen = (element: Element) => element.checkVisibility({ visibilityProperty: true });
