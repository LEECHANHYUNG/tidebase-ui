/** What a key could press, or what would bring up the keyboard of a phone. */
const CONTROL =
  'a[href], area[href], button, input, select, textarea, summary, iframe, object, audio, video, [contenteditable], [tabindex]:not([tabindex="-1"])';
/** What screen readers skip, and what they only listen to. Nobody would know where they are. */
const NO_PLACE = '[aria-hidden="true"], [aria-live], [role="alert"], [role="log"], [role="status"]';

interface Place {
  /** Whether something new came where `leaving` was, or where all that went with it was. */
  isTaken: () => boolean;
  focus: () => void;
}

/**
 * Finds out where focus can go when `leaving`, which has it, goes away. Call it while that is
 * still on the page, and what it returns once it is gone.
 *
 * Focus goes to what comes after it, or else before it, or else to what is around it, and only
 * then further away. It goes to a place, and not to a button or a text field: somebody who holds
 * Enter for a moment too long would press the button, and the keyboard of a phone would cover
 * the page. From there Tab goes on.
 */
export function rememberPlace(leaving: Element): Place {
  const places: Element[] = [];
  const around: Element[] = [];
  // Also <body> and shadow roots, where focus cannot go.
  const parents: ParentNode[] = [];
  for (let at: Element | null = leaving; at && at !== document.body; at = parentOf(at)) {
    if (at !== leaving) {
      places.push(at);
      around.push(at);
    }
    if (at.parentNode) parents.push(at.parentNode);
    for (let it = at.nextElementSibling; it; it = it.nextElementSibling) places.push(it);
    for (let it = at.previousElementSibling; it; it = it.previousElementSibling) places.push(it);
  }
  return {
    isTaken: () => {
      const rest = parents.find((it) => it.isConnected);
      return !!rest && [...rest.children].some((it) => !places.includes(it));
    },
    focus: () => {
      // Where all is empty, at least something that is still there.
      for (const it of [...places.filter(hasContent), ...around]) if (focusPlace(it)) return;
    },
  };
}

const parentOf = (element: Element): Element | null => {
  if (element.parentElement) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
};

const hasContent = (element: Element) =>
  !!element.textContent?.trim() || !!element.querySelector("img, svg, canvas, input, textarea");

/** Whether it has focus now. Something hidden, inert or gone cannot take it. */
function focusPlace(element: Element): boolean {
  if (!(element instanceof HTMLElement) || !element.isConnected) return false;
  if (element.matches(CONTROL) || element.closest(NO_PLACE)) return false;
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
