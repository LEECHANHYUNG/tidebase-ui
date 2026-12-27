/** What a key could press, or what would bring up the keyboard of a phone. */
const CONTROL =
  'a[href], area[href], button, input, select, textarea, summary, iframe, object, audio, video, [contenteditable], [tabindex]:not([tabindex="-1"])';

/**
 * Finds out where focus can go when `leaving`, which has it, goes away. Call it while that is
 * still on the page, and what it returns once it is gone.
 *
 * Focus goes to what comes after it, or else before it, or else to what is around it. It goes
 * to a place, and not to a button or a text field: somebody who holds Enter for a moment too
 * long would press the button, and the keyboard of a phone would cover the page. From there
 * Tab goes on.
 */
export function rememberPlace(leaving: Element): () => void {
  const beside: Element[] = [];
  const around: Element[] = [];
  for (let at: Element | null = leaving; at && at !== document.body; at = parentOf(at)) {
    if (at !== leaving) around.push(at);
    for (let it = at.nextElementSibling; it; it = it.nextElementSibling) beside.push(it);
    for (let it = at.previousElementSibling; it; it = it.previousElementSibling) beside.push(it);
  }
  return () => {
    for (const it of [...beside.filter(hasContent), ...around]) if (focusPlace(it)) return;
  };
}

const parentOf = (element: Element): Element | null => {
  if (element.parentElement) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
};

const hasContent = (element: Element) =>
  !!element.textContent?.trim() || !!element.querySelector("img, svg, canvas");

/** Whether it has focus now. Something hidden, inert or gone cannot take it. */
function focusPlace(element: Element): boolean {
  if (!(element instanceof HTMLElement) || !element.isConnected || element.matches(CONTROL)) {
    return false;
  }
  const isOwn = !element.hasAttribute("tabindex");
  if (isOwn) element.tabIndex = -1;
  // It is next to where the user is already.
  element.focus({ preventScroll: true });
  const isFocused = (element.getRootNode() as Document | ShadowRoot).activeElement === element;
  if (isOwn) {
    if (isFocused) {
      element.addEventListener("blur", () => element.removeAttribute("tabindex"), { once: true });
    } else element.removeAttribute("tabindex");
  }
  return isFocused;
}
