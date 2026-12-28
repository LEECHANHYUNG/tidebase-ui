import { isOnlyLeft, isSeen, type Looks, override, showAround } from "./drawn.ts";
import { hasFocus } from "./elements.ts";

const CANDIDATES = [
  "a[href]",
  "area[href]",
  "audio[controls]",
  "button",
  "iframe",
  "input",
  "select",
  "summary",
  "textarea",
  "video[controls]",
  '[contenteditable]:not([contenteditable="false"])',
  "[tabindex]",
].join();

/** Part of a drawing can have focus just as well, and does not differ in what is used here. */
const isFocusable = (element: Element): element is HTMLElement =>
  element instanceof HTMLElement || element instanceof SVGElement;

/** What has focus, also inside of a shadow root. Nothing if it is only the page. */
export function focusedElement(): HTMLElement | undefined {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active && isFocusable(active) && active !== document.body ? active : undefined;
}

const isRadio = (element: Element): element is HTMLInputElement =>
  element instanceof HTMLInputElement && element.type === "radio" && element.name !== "";

/** Tab stops once at radio buttons that belong together. */
function isSameStop(one: Element, other: Element): boolean {
  if (one === other) return true;
  if (!isRadio(one) || !isRadio(other)) return false;
  return one.name === other.name && one.form === other.form;
}

/** Tab goes to the one of them that is on. */
function isPassedOver(element: Element): boolean {
  if (!isRadio(element) || element.checked) return false;
  const root = element.getRootNode() as Document | ShadowRoot;
  const others = root.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked');
  return [...others].some((it) => isSameStop(it, element));
}

/** Does Tab stop at it? */
export function isReachable(element: Element): element is HTMLElement {
  return (
    isFocusable(element) &&
    element.matches(CANDIDATES) &&
    !element.matches(":disabled, [inert], [inert] *") &&
    !(element.hasAttribute("tabindex") && element.tabIndex < 0) &&
    !isPassedOver(element) &&
    element.checkVisibility({ visibilityProperty: true })
  );
}

/** The children in what is drawn: those of a shadow root, and what fills a slot. */
function drawnChildren(element: Element): Element[] {
  const filling = element instanceof HTMLSlotElement ? element.assignedElements() : [];
  return filling.length > 0 ? filling : [...(element.shadowRoot ?? element).children];
}

/** The first thing inside that Tab stops at, or the last one. */
export function findReachable(
  root: Element,
  end: "first" | "last" = "first",
  isWanted: (element: HTMLElement) => boolean = () => true,
): HTMLElement | undefined {
  const children = drawnChildren(root);
  const isLast = end === "last";
  for (const child of isLast ? children.reverse() : children) {
    const own = isReachable(child) && isWanted(child) ? child : undefined;
    const found = (!isLast && own) || findReachable(child, end, isWanted) || own;
    if (found) return found;
  }
  return undefined;
}

/** Is any of it on the screen? */
export function isInSight(element: Element): boolean {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return bottom > 0 && right > 0 && top < window.innerHeight && left < window.innerWidth;
}

/**
 * The page does not move if any of it can be seen already. True if it has focus now. With what
 * it was like before, it can also be something that shows only while it has focus.
 */
export function tryFocus(
  element: HTMLElement,
  { mayScroll = true, seen }: { mayScroll?: boolean; seen?: Looks | undefined } = {},
): boolean {
  if (isSeen(element)) {
    element.focus({ preventScroll: !mayScroll || isInSight(element) });
  } else if (
    seen &&
    isOnlyLeft(element, seen) &&
    // These have to be opened.
    !element.closest("dialog:not([open]), [popover]:not(:popover-open)")
  ) {
    const hideAgain = [showAround(element, seen), override(element, { visibility: "visible" })];
    element.focus({ preventScroll: true });
    for (const it of hideAgain) it();
    // Only now it is known whether there is anything to see.
    if (mayScroll && isSeen(element) && !isInSight(element)) {
      element.scrollIntoView({ block: "nearest" });
    }
  }
  if (isSeen(element)) return hasFocus(element);
  // Some browsers say for a moment that something has focus which was just hidden.
  if (hasFocus(element)) element.blur();
  return false;
}

/** Moves focus to where Tab comes in: the first thing, or the last one with Shift. */
export function enterAtEnd({ shiftKey }: KeyboardEvent, content: HTMLElement): void {
  (findReachable(content, shiftKey ? "last" : "first") ?? content).focus();
}

/**
 * Tab goes from the last thing in there to the first one, and back. The browser would go on to
 * its own buttons.
 */
export function keepTabInside(event: KeyboardEvent, content: HTMLElement): void {
  const edge = findReachable(content, event.shiftKey ? "first" : "last");
  const active = focusedElement();
  const isAtEdge =
    !edge || (active && isSameStop(active, edge)) || (event.shiftKey && active === content);
  if (!isAtEdge) return;
  event.preventDefault();
  enterAtEnd(event, content);
}
