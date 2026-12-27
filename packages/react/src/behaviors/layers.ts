import { isComposing } from "../composition.ts";
import { hasFocus } from "./elements.ts";

/** Something that is open on top of the page. */
export interface Layer {
  trigger: HTMLElement;
  content: HTMLElement;
  dismiss(reason: "escape" | "tab" | "outside-press"): void;
  /** Moves focus into it, for an arrow key that is pressed while focus is elsewhere. */
  enter(to: "first" | "last"): void;
  /** Runs when focus has moved somewhere on the page. */
  noteFocus(): void;
}

/** A finger that moves further than this is scrolling, not pressing. */
const PRESS_SLOP = 10;

/** What is open right now, the last one opened at the end. */
const layers: Layer[] = [];
let listening: AbortController | undefined;

/** Only the one on top reacts to the user, so that each key and press closes one of them. */
const topLayer = () => layers.findLast(({ content }) => content.isConnected);

/** Returns a function that takes it away again. */
export function addLayer(layer: Layer): () => void {
  layers.push(layer);
  listening ??= listen();
  return () => {
    layers.splice(layers.indexOf(layer), 1);
    if (layers.length > 0) return;
    listening?.abort();
    listening = undefined;
  };
}

/** Is it in the layer, or in one that was opened from there? */
export function isWithin(layer: Pick<Layer, "trigger" | "content">, node: Node): boolean {
  const { trigger, content } = layer;
  return (
    content.contains(node) ||
    trigger.contains(node) ||
    layers.some((it) => it !== layer && content.contains(it.trigger) && isWithin(it, node))
  );
}

/** A press on the trigger, or on a <label> of it, toggles. That is not a press outside. */
function isInside({ trigger, content }: Layer, event: Event): boolean {
  const labels = (trigger as Partial<HTMLButtonElement>).labels ?? [];
  const path = event.composedPath();
  return [content, trigger, ...labels].some((it) => path.includes(it));
}

/**
 * Safari before iOS 18.3 ignores taps outside a `popover="auto"`
 * (https://bugs.webkit.org/show_bug.cgi?id=267688). The popover is "manual" and
 * the outside press is detected here, so every browser runs the same code.
 */
function listen(): AbortController {
  const controller = new AbortController();
  const always = { capture: true, signal: controller.signal };
  let press: { id: number; x: number; y: number; layer: Layer } | undefined;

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
      const layer = topLayer();
      if (!layer || isInside(layer, event)) return;
      if (event.pointerType === "mouse") {
        layer.dismiss("outside-press");
      } else if (event.isPrimary) {
        press = { id: event.pointerId, x: event.clientX, y: event.clientY, layer };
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
      const { x, y, layer } = press;
      press = undefined;
      const moved = Math.hypot(event.clientX - x, event.clientY - y);
      if (moved <= PRESS_SLOP && layers.includes(layer)) layer.dismiss("outside-press");
    },
    always,
  );
  // The browser took the touch over, usually to scroll.
  document.addEventListener("pointercancel", () => (press = undefined), always);

  document.addEventListener(
    "keydown",
    (event) => {
      const layer = topLayer();
      if (!layer || isComposing(event)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        layer.dismiss("escape");
      } else if (event.key === "Tab") {
        // Not prevented: the browser moves on from the trigger, which gets
        // focus back first.
        layer.dismiss("tab");
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        // With one of these, the key selects or jumps in the text field that has focus.
        if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
        if (layers.some(({ content }) => hasFocus(content))) return;
        event.preventDefault();
        layer.enter(event.key === "ArrowDown" ? "first" : "last");
      }
    },
    always,
  );
  return controller;
}
