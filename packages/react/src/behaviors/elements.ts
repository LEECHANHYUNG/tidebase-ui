/** Input types that do not bring up a keyboard. */
const NOT_TYPED = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

/** True when keys write into it, and when moving focus away would close the on-screen keyboard. */
export function isTextField(target: EventTarget | null): boolean {
  const element = target as Partial<HTMLInputElement> | null;
  if (element?.localName === "input") return !NOT_TYPED.has(element.type ?? "");
  return element?.localName === "textarea" || element?.isContentEditable === true;
}

/** Is focus on the element or in it? Also inside of a shadow root. */
export const hasFocus = (element: HTMLElement) => element.contains(focusedIn(element));

/** What has focus in the document, or in the shadow root, that the element is in. */
export const focusedIn = (element: HTMLElement) =>
  (element.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;

/** The browser drops focus to the body when it removes or hides what has it. */
export const isFocusLost = () =>
  !document.activeElement || document.activeElement === document.body;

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

/** Does it say anything to a screen reader? Not all of how names are computed, but close. */
export function hasName(element: Element): boolean {
  if (element.getAttribute("aria-hidden") === "true") return false;
  const says = (name: string) => Boolean(element.getAttribute(name)?.trim());
  if (["aria-label", "aria-labelledby", "title", "alt"].some(says)) return true;
  if ((element as Partial<HTMLButtonElement>).labels?.length) return true;
  return [...element.childNodes].some((node) =>
    node instanceof Element ? hasName(node) : node instanceof Text && node.data.trim() !== "",
  );
}

/** Out of use, by itself or by a <fieldset>. It can still have focus with `aria-disabled`. */
export const isOff = (element: Element) => element.matches(':disabled, [aria-disabled="true"]');

/** The direction of the text decides which side comes first, and what the arrow keys mean. */
export const isRightToLeft = (element: Element) => getComputedStyle(element).direction === "rtl";
