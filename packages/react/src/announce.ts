import { visuallyHidden } from "./shared.css.ts";

/**
 * Screen readers miss text that arrives together with its live region. The wait also
 * skips work that is over at once.
 */
const DELAY = 100;

/**
 * Has screen readers say something without moving focus. Returns a function that takes
 * it back. The text goes into the modal dialog around `near`, if there is one, because
 * everything outside of it is silent. While `near` cannot be seen, as in a dialog that is
 * still closed, it waits.
 */
export function announce(text: string, near: Element): () => void {
  const message = document.createElement("div");
  message.textContent = text;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const say = () => {
    const region = regionFor(near);
    timer = setTimeout(() => region.append(message), DELAY);
  };
  const stopWaiting = whenDrawn(near, say);
  return () => {
    stopWaiting();
    clearTimeout(timer);
    message.remove();
  };
}

function regionFor(near: Element): Element {
  const home = near.closest('dialog:modal, [aria-modal="true"]') ?? document.body;
  const found = home.querySelector(":scope > [data-tide-announcer]");
  if (found) return found;
  const region = document.createElement("div");
  region.className = visuallyHidden;
  region.setAttribute("data-tide-announcer", "");
  region.setAttribute("aria-live", "polite");
  home.append(region);
  return region;
}

/** Runs it at once if the element is on the screen, and else as soon as it is. */
function whenDrawn(element: Element, run: () => void): () => void {
  if (element.checkVisibility()) {
    run();
    return () => {};
  }
  // What hides it gets a size when it shows. The element itself may never have one.
  let hidden = element;
  while (hidden.parentElement?.checkVisibility() === false) hidden = hidden.parentElement;
  const observer = new ResizeObserver(() => {
    if (!element.checkVisibility()) return;
    observer.disconnect();
    run();
  });
  observer.observe(hidden);
  return () => observer.disconnect();
}
