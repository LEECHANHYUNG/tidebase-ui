import { isComposing } from "../composition.ts";
import { drawnParent } from "./drawn.ts";
import { hasFocus, isFocusLost } from "./elements.ts";
import { enterAtEnd, keepTabInside } from "./reachable.ts";

/** Something that is open on top of the page. */
export interface Layer {
  /** What it was opened from. */
  trigger: HTMLElement | undefined;
  content: HTMLElement;
  /** It covers everything below, so nothing there can have focus or be pressed. */
  isModal: boolean;
  dismiss(reason: "escape" | "tab" | "outside-press" | "content-hidden"): void;
  /** Takes it off the screen until what it lies in can be seen again. */
  suspend(): void;
  /** Moves focus into it, for an arrow key that is pressed while focus is elsewhere. */
  enter?(to: "first" | "last"): void;
  /** Runs when focus has moved somewhere on the page. */
  noteFocus(): void;
  /** Moves focus to what opened it. True if that worked. */
  goBack(): boolean;
  /** What it was opened from, if that was open itself. */
  around: Layer | undefined;
}

/** A finger that moves further than this is scrolling, not pressing. */
const PRESS_SLOP = 10;

/** What is open right now, the last one opened at the end. */
const layers: Layer[] = [];
let listening: AbortController | undefined;

/** Only the one on top reacts to a key, so that each one closes one of them. */
export const topLayer = () => layers.findLast(({ content }) => content.isConnected);

/** Those that nothing covers. If there is a modal, it is the first one. */
const uncovered = () =>
  layers.slice(
    Math.max(
      0,
      layers.findLastIndex((it) => it.isModal),
    ),
  );

/** The closest one that the element is in, and that `content` was opened from. */
export function layerAround(element: Element | undefined, content: HTMLElement): Layer | undefined {
  const around = element && layers.findLast((it) => it.content.contains(element));
  // Two dialogs can lead to each other. The way back is that of the first time.
  for (let it = around; it; it = it.around) if (it.content === content) return it;
  return around;
}

/** The ones whose content lies in there, the one on top first. */
export const layersInside = (content: HTMLElement) =>
  layers.filter((it) => it.content !== content && content.contains(it.content)).reverse();

/** Returns a function that takes it away again. */
export function addLayer(layer: Layer): () => void {
  layers.push(layer);
  listening ??= listen();
  const { content } = layer;
  // Not on the document: Safari on iOS sends no click there from what is no button.
  const onClick = (event: MouseEvent) => finishBackdropPress(layer, event);
  if (layer.isModal) content.addEventListener("click", onClick);
  return () => {
    content.removeEventListener("click", onClick);
    layers.splice(layers.indexOf(layer), 1);
    if (layers.length > 0) return;
    listening?.abort();
    listening = undefined;
  };
}

/** Those that were opened from there. For a moment, two dialogs can each have opened the other. */
const openedFrom = (content: HTMLElement) =>
  layers
    .slice(layers.findIndex((it) => it.content === content) + 1)
    .filter(({ trigger }) => trigger !== undefined && content.contains(trigger));

/** Is it in the layer, or in one that was opened from there? */
export function isWithin(layer: Pick<Layer, "trigger" | "content">, node: Node): boolean {
  const { trigger, content } = layer;
  return (
    content.contains(node) ||
    trigger?.contains(node) === true ||
    openedFrom(content).some((it) => isWithin(it, node))
  );
}

/** A press on the trigger, or on a <label> of it, toggles. That is not a press outside. */
function isInside(layer: Layer, event: Event): boolean {
  const { trigger, content } = layer;
  const labels = (trigger as Partial<HTMLButtonElement> | undefined)?.labels ?? [];
  const path = event.composedPath();
  return (
    [content, trigger, ...labels].some((it) => it && path.includes(it)) ||
    // Neither is one on something that was opened from there.
    openedFrom(content).some((it) => isInside(it, event))
  );
}

/** All that a press is outside of, the one on top first. A modal has a backdrop for that. */
const outsideOf = (event: Event) =>
  uncovered()
    .filter((it) => !it.isModal && it.content.isConnected && !isInside(it, event))
    .reverse();

/** The backdrop belongs to the dialog, so the browser says that the dialog itself was pressed. */
function isOnBackdrop({ content }: Layer, event: MouseEvent): boolean {
  if (event.composedPath()[0] !== content) return false;
  const { left, top, right, bottom } = content.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  return x < left || x > right || y < top || y > bottom;
}

/** The modal on top, if a press has begun on its backdrop. */
let pressed: Layer | undefined;

/**
 * A press on the backdrop closes the dialog with its click, the last event there is. After
 * the first one, the others would go to what is behind it. Both ends have to be on the
 * backdrop: selecting text can begin in the dialog and end out there.
 */
function finishBackdropPress(layer: Layer, event: MouseEvent) {
  const isPress = pressed === layer && isOnBackdrop(layer, event);
  pressed = undefined;
  if (isPress && topLayer() === layer) layer.dismiss("outside-press");
}

function isDrawnIn(element: Element, around: Element): boolean {
  for (let it: Element | null = element; it; it = drawnParent(it)) if (it === around) return true;
  return false;
}

/**
 * Does the key belong to something on top that is none of these? The product, or another copy
 * of this package, can have opened a dialog, and the browser closes its own popovers.
 */
function isForOthers(event: KeyboardEvent): boolean {
  // Also out of a shadow root.
  const path = event.composedPath().filter((it) => it instanceof Element);
  const modal = path.find((it) => it.matches("dialog:modal"));
  if (modal && !layers.some(({ content }) => isDrawnIn(content, modal))) return true;
  const top = topLayer();
  if (event.key !== "Escape" || !top?.isModal) return false;
  // A modal closes those below it when it opens, except for the one that it lies in.
  const popovers = '[popover]:not([popover="manual"]):popover-open';
  const all = [
    ...document.querySelectorAll(popovers),
    ...path.filter((it) => it.matches(popovers)),
  ];
  return all.some((it) => !isDrawnIn(top.content, it));
}

function dismissAll(outside: Layer[]) {
  // One of them may have taken others with it.
  for (const it of outside) if (layers.includes(it)) it.dismiss("outside-press");
}

/**
 * Safari before iOS 18.3 ignores taps outside a `popover="auto"`
 * (https://bugs.webkit.org/show_bug.cgi?id=267688). The popover is "manual" and
 * the outside press is detected here, so every browser runs the same code.
 */
function listen(): AbortController {
  const controller = new AbortController();
  const always = { capture: true, signal: controller.signal };
  let press: { id: number; x: number; y: number; outside: Layer[] } | undefined;

  document.addEventListener(
    "focusin",
    () => {
      for (const layer of layers) layer.noteFocus();
    },
    always,
  );

  document.addEventListener(
    "pointerdown",
    (event) => {
      press = undefined;
      const top = topLayer();
      const isPress = event.isPrimary && event.button === 0;
      pressed = isPress && top?.isModal && isOnBackdrop(top, event) ? top : undefined;
      const outside = outsideOf(event);
      if (event.pointerType === "mouse") dismissAll(outside);
      else if (event.isPrimary) {
        press = { id: event.pointerId, x: event.clientX, y: event.clientY, outside };
      }
    },
    always,
  );
  // A touch closes on release and only if it stayed in place. Closing on
  // contact would make it impossible to scroll the page with the menu open.
  document.addEventListener(
    "pointerup",
    (event) => {
      if (press?.id !== event.pointerId) return;
      const { x, y, outside } = press;
      press = undefined;
      const moved = Math.hypot(event.clientX - x, event.clientY - y);
      if (moved <= PRESS_SLOP) dismissAll(outside);
    },
    always,
  );
  // The browser took the touch over, usually to scroll.
  document.addEventListener("pointercancel", () => (press = undefined), always);
  // Focus would move to the dialog itself.
  document.addEventListener(
    "mousedown",
    (event) => {
      const [bottom] = uncovered();
      if (bottom?.isModal && isOnBackdrop(bottom, event)) event.preventDefault();
    },
    always,
  );

  /** Held down, it closes only one: the user has seen no more than that. */
  const onEscape = (layer: Layer, event: KeyboardEvent) => {
    // Or else the browser closes the dialog below as well.
    event.preventDefault();
    if (!event.repeat) layer.dismiss("escape");
  };

  document.addEventListener(
    "keydown",
    (event) => {
      if (isForOthers(event)) return;
      const [modal] = uncovered();
      if (event.key === "Tab" && modal?.isModal) {
        // Safari can pass over buttons, so that it leaves before the last one.
        setTimeout(() => {
          if (layers.includes(modal) && isFocusLost()) enterAtEnd(event, modal.content);
        });
      }
      const layer = topLayer();
      if (!layer || layer.isModal || isComposing(event)) return;
      if (event.key === "Escape") {
        onEscape(layer, event);
      } else if (event.key === "Tab") {
        // Not prevented: the browser moves on from the trigger, which gets
        // focus back first.
        layer.dismiss("tab");
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        // With one of these, the key selects or jumps in the text field that has focus.
        if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
        if (uncovered().some((it) => !it.isModal && hasFocus(it.content))) return;
        event.preventDefault();
        layer.enter?.(event.key === "ArrowDown" ? "first" : "last");
      }
    },
    always,
  );
  // Later than the others, also those of React: what is in a dialog can need the key itself.
  document.addEventListener(
    "keydown",
    (event) => {
      const layer = topLayer();
      if (!layer?.isModal || event.defaultPrevented || isForOthers(event)) return;
      if (event.key === "Tab" && !event.ctrlKey && !event.metaKey) {
        return keepTabInside(event, layer.content);
      }
      if (event.key !== "Escape") return;
      // The key ends what is being written, and the browser would close the dialog.
      if (isComposing(event)) event.preventDefault();
      else onEscape(layer, event);
    },
    { signal: controller.signal },
  );
  return controller;
}
