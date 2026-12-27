/** What a key could press, or what would bring up the keyboard of a phone. */
const CONTROL =
  'a[href], area[href], button, input, select, textarea, summary, iframe, object, audio, video, [contenteditable], [tabindex]:not([tabindex="-1"])';
/**
 * What hears keys such as the arrows, also from what is in it. Somebody who wants to scroll would
 * choose another radio.
 */
const HEARS_KEYS =
  '[role="application"], [role="combobox"], [role="grid"], [role="listbox"], [role="menu"], [role="menubar"], [role="radiogroup"], [role="scrollbar"], [role="slider"], [role="spinbutton"], [role="tablist"], [role="textbox"], [role="toolbar"], [role="tree"], [role="treegrid"]';
/** What screen readers skip, and what they only listen to. Nobody would know where they are. */
const NO_PLACE = `${HEARS_KEYS}, [aria-hidden="true"], [aria-live], [role="alert"], [role="log"], [role="status"]`;

/** What Tab does not stop at, even if it is one of `CONTROL`. */
const NO_STOP = ':disabled, [tabindex="-1"], [inert], [inert] *';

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
 * the page. From there Tab goes on, so nothing that Tab stops at is passed over.
 */
export function rememberPlace(leaving: Element): Place {
  // First where it is itself, and then ever further out.
  const levels: { at: Element; after: Element[]; before: Element[] }[] = [];
  // Also <body> and shadow roots, where focus cannot go.
  const parents: ParentNode[] = [];
  for (
    let at: Element | null = leaving;
    at && at !== leaving.ownerDocument.body;
    at = parentOf(at)
  ) {
    const level = { at, after: [] as Element[], before: [] as Element[] };
    levels.push(level);
    if (at.parentNode) parents.push(at.parentNode);
    for (let it = at.nextElementSibling; it; it = it.nextElementSibling) level.after.push(it);
    for (let it = at.previousElementSibling; it; it = it.previousElementSibling) {
      level.before.push(it);
    }
  }
  const focusContent = (element: Element) => hasContent(element) && focusPlace(element);
  return {
    isTaken: () => {
      const rest = parents.find((it) => it.isConnected);
      const known = new Set(levels.flatMap(({ at, after, before }) => [at, ...after, ...before]));
      return !!rest && [...rest.children].some((it) => !known.has(it));
    },
    focus: () => {
      for (const { at, after, before } of levels) {
        if (focusContent(at)) return;
        for (const it of after) {
          if (focusContent(it)) return;
          if (isStop(it)) break;
        }
        if (before.some(focusContent)) return;
      }
      // Where all is empty, at least something that is still there.
      levels.some(({ at }) => focusPlace(at));
    },
  };
}

// Without `instanceof ShadowRoot`: in a frame that is another class.
const parentOf = (element: Element): Element | null =>
  element.parentElement ?? (element.getRootNode() as Partial<ShadowRoot>).host ?? null;

const hasContent = (element: Element) =>
  !!element.textContent?.trim() || !!element.querySelector("img, svg, canvas, input, textarea");

/** It gives focus to the first thing in it that takes it, such as a button. */
const passesFocusOn = (element: Element) => !!element.shadowRoot?.delegatesFocus;

/** Whether Tab stops there, or at something that is in it. */
const isStop = (element: Element) =>
  element.isConnected &&
  [element, ...element.querySelectorAll(CONTROL)].some(
    (it) =>
      (it.matches(`:is(${CONTROL}):not(${NO_STOP})`) || passesFocusOn(it)) && it.checkVisibility(),
  );

/** Whether it has focus now. Something hidden, inert or gone cannot take it. */
function focusPlace(element: Element): boolean {
  const view = element.ownerDocument.defaultView;
  if (!view || !(element instanceof view.HTMLElement) || !element.isConnected) return false;
  if (element.matches(CONTROL) || element.closest(NO_PLACE) || passesFocusOn(element)) return false;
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
