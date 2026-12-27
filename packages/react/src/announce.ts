import { visuallyHidden } from "./shared.css.ts";

/**
 * Screen readers miss text that arrives together with its live region. The wait also
 * skips work that is over at once.
 */
const DELAY = 100;

/**
 * Has screen readers say something without moving focus. Returns a function that takes
 * it back. The text goes into the modal dialog around `near`, if there is one, because
 * everything outside of it is silent.
 */
export function announce(text: string, near: Element): () => void {
  const home = near.closest('dialog:modal, [aria-modal="true"]') ?? document.body;
  let region = home.querySelector(":scope > [data-tide-announcer]");
  if (!region) {
    region = document.createElement("div");
    region.className = visuallyHidden;
    region.setAttribute("data-tide-announcer", "");
    region.setAttribute("aria-live", "polite");
    home.append(region);
  }
  const message = document.createElement("div");
  message.textContent = text;
  const timer = setTimeout(() => region.append(message), DELAY);
  return () => {
    clearTimeout(timer);
    message.remove();
  };
}
