/** The parent in what is drawn: out of a shadow root to its host, and into a slot. */
export function drawnParent(element: Element): Element | null {
  if (element.assignedSlot) return element.assignedSlot;
  return element.parentElement ?? (element.getRootNode() as Partial<ShadowRoot>).host ?? null;
}

/** The outermost thing that is not on the screen, of the element and what is around it. */
export function findHidden(element: Element | null): Element | undefined {
  let hidden: Element | undefined;
  for (let it = element; it; it = drawnParent(it)) {
    // It says nothing of its own that what is folded away in it cannot be seen.
    if (it.matches("details:not([open])")) hidden = it;
    if (it.checkVisibility()) break;
    // It has no box of its own, also while what it holds can be seen.
    if (getComputedStyle(it).display !== "contents") hidden = it;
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
    // A <details> can stay as large as it was.
    document.addEventListener("toggle", look, { capture: true });
    stop = () => {
      observer.disconnect();
      document.removeEventListener("toggle", look, { capture: true });
    };
  };
  wait();
  return () => stop();
}
