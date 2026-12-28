import { flushSync } from "react-dom";
import { announce } from "./announce.ts";
import { visibleArea } from "./behaviors/create-position.ts";
import { keepPresses, onRelease } from "./behaviors/presses.ts";
import * as tabs from "./bottom-tabs.css.ts";
import { isComposing } from "./composition.ts";
import { STILL } from "./toast.css.ts";
import {
  dropToast,
  type OpenToast,
  type ToastCloseReason,
  type ToastOptions,
} from "./toast-store.ts";

/** Between the toast and the tabs below it, in px. */
const GAP = 8;
/** Between the toast and the on-screen keyboard, in px. */
const EDGE = 16;
/**
 * If it moves to another place this soon, in ms, it is said again there. A dialog that closes
 * takes the words along, or focus moves and cuts them off. Later on they have been heard.
 */
const HEARD = 1000;

const PRESSES = [
  "pointerdown",
  "mousedown",
  "touchstart",
  "touchend",
  "pointerup",
  "mouseup",
  "click",
  "keydown",
  "keypress",
  "keyup",
];

/** A dialog that is around the toast must not take a press on it for one on itself. */
function stayInside(event: Event) {
  if (event instanceof KeyboardEvent && event.key !== "Enter" && event.key !== " ") return;
  if ((event.currentTarget as Element).parentNode !== document.body) event.stopPropagation();
}

/** Closes it, and tells the product once React has drawn that and focus is back. */
export function dismiss(toast: OpenToast, reason: ToastCloseReason) {
  flushSync(() => dropToast(reason, toast))();
}

/** The words for screen readers. The stops make them pause. */
function wordsOf({ title, description, action }: ToastOptions): string {
  return [title, description, action?.label]
    .filter((it) => it !== undefined && it !== "")
    .map((it) => (/[.!?…。]\s*$/.test(it as string) ? it : `${it}.`))
    .join(" ");
}

/** The browser blocks everything outside of it. */
function topModal(): Element | undefined {
  const open = [...document.querySelectorAll("dialog:modal")];
  if (open.length < 2) return open[0];
  // Their order on the page says nothing. A point on the screen can only hit the top one, or
  // what is behind it, which counts as a part of it.
  const { clientWidth, clientHeight } = document.documentElement;
  const hit = document.elementFromPoint(clientWidth / 2, clientHeight / 2);
  return hit?.closest("dialog:modal") ?? open.at(-1);
}

type Focusable = Element & HTMLOrSVGElement;

const isFocusable = (it: EventTarget | null): it is Focusable =>
  it instanceof HTMLElement || it instanceof SVGElement;

function focusedElement(): Focusable | undefined {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return isFocusable(element) ? element : undefined;
}

/** It can take the browser a moment to notice that what has focus was hidden. */
function isFocusLost(): boolean {
  const active = focusedElement();
  return !active || active === document.body || !active.checkVisibility();
}

/** To there, or if it was in a menu that has closed, to the button of that. */
function focusOn(target: Focusable | undefined) {
  const ways: Element[] = target ? [target] : [];
  const closed = new Set<Element>();
  for (const it of ways) {
    if (it.checkVisibility()) {
      if (isFocusable(it)) it.focus({ preventScroll: true });
      return;
    }
    const popup = it.closest("[popover][id]");
    // What is in one of them can lead back to it. Looking twice would never end.
    if (!popup || closed.has(popup)) continue;
    closed.add(popup);
    ways.push(...document.querySelectorAll(`[aria-controls~="${CSS.escape(popup.id)}"]`));
  }
}

/** A dialog that has opened while focus was on the toast, and has taken it. */
interface Cover {
  dialog: Element;
  focused: Focusable;
  origin: Focusable | undefined;
}

/**
 * What a `<Toast />` does with its tag: puts it where it can be seen and pressed, counts its
 * time, and knows the way back for focus. React draws into `slot()`, which can move to another
 * place without React knowing.
 */
export function createToastView() {
  let slot: HTMLElement | undefined;
  let region: HTMLElement | undefined;
  let anchor: HTMLElement | undefined;
  let toast: OpenToast | undefined;
  let listening: AbortController | undefined;
  let frame = 0;
  /** How far it is above the bottom of the screen because of what is there, in px. */
  let lift = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let startedAt: number | undefined;
  /** Every mouse and finger that is on it. */
  const pointers = new Set<number>();
  /** What has focus in here, also when the browser has just dropped it. */
  let focused: Focusable | undefined;
  let origin: Focusable | undefined;
  let covers: Cover[] = [];
  /** Hears of a dialog around it that closes and opens again, which puts that on top of it. */
  let openings: MutationObserver | undefined;
  let isBelow = false;
  let takeBack: (() => void) | undefined;

  const getSlot = () => {
    if (!slot) {
      slot = document.createElement("div");
      slot.style.display = "contents";
      for (const type of PRESSES) slot.addEventListener(type, stayInside);
    }
    return slot;
  };

  function pause() {
    clearTimeout(timer);
    if (toast && startedAt !== undefined) toast.left -= performance.now() - startedAt;
    startedAt = undefined;
  }

  /** Counts on from where it stopped, unless something holds it. */
  function count() {
    pause();
    const shown = toast;
    if (!shown || pointers.size > 0 || region?.contains(document.activeElement)) return;
    startedAt = performance.now();
    timer = setTimeout(() => dismiss(shown, "timeout"), shown.left);
  }

  function hold(pointer: number, isOn: boolean) {
    if (pointers.has(pointer) === isOn) return;
    if (isOn) pointers.add(pointer);
    else pointers.delete(pointer);
    count();
  }

  function say(toast: OpenToast, region: HTMLElement) {
    const now = performance.now();
    if (toast.saidAt !== undefined && now - toast.saidAt > HEARD) return;
    toast.saidAt = now;
    takeBack?.();
    takeBack = announce(wordsOf(toast.options), region);
  }

  function follow() {
    if (!region || !toast) return;
    const [slot, home] = [getSlot(), topModal() ?? document.body];
    if (slot.parentNode !== home || isBelow) {
      const isTaken = focused && !region.contains(document.activeElement);
      if (focused && isTaken && home !== document.body && slot.parentNode !== home) {
        covers.push({ dialog: home, focused, origin });
      }
      slot.toggleAttribute(STILL, toast.wasShown);
      // Leaving the page closes a popover, and showing it again puts it on top of all others.
      home.append(slot);
      region.showPopover();
      isBelow = false;
      openings?.disconnect();
      if (home !== document.body) openings?.observe(home, { attributeFilter: ["open"] });
      toast.wasShown = true;
      if (focused && isFocusLost()) focused.focus({ preventScroll: true });
      say(toast, region);
    }
    uncover(region);
    if (focused && !region.contains(document.activeElement)) focused = undefined;

    const theme = anchor?.closest("[data-theme]:not(:root)")?.getAttribute("data-theme");
    if (!theme) slot.removeAttribute("data-theme");
    else if (theme !== slot.getAttribute("data-theme")) slot.setAttribute("data-theme", theme);

    const next = findLift(region);
    if (next !== lift) region.style.translate = `0 ${-next}px`;
    lift = next;
  }

  /** Focus is again where it was before the dialog, and so is the way back from there. */
  function uncover(region: HTMLElement) {
    for (let it = covers.at(-1); it && !it.dialog.matches(":modal"); it = covers.at(-1)) {
      covers.pop();
      if (isFocusLost()) focusOn(region.contains(it.focused) ? it.focused : region);
      if (region.contains(document.activeElement)) origin = it.origin;
    }
  }

  function findLift(region: HTMLElement): number {
    const box = region.getBoundingClientRect();
    const lowest = box.bottom + lift;
    const { visualViewport } = window;
    const { top, height } = visualViewport
      ? visibleArea(visualViewport, { left: window.scrollX, top: window.scrollY })
      : { top: 0, height: document.documentElement.clientHeight };
    let bottom = Math.min(lowest, top + height - EDGE);
    for (const bar of document.querySelectorAll(`.${tabs.bar}`)) {
      if (!bar.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const it = bar.getBoundingClientRect();
      const above = it.top - GAP;
      const isInTheWay = above < bottom && it.bottom > bottom - box.height;
      if (isInTheWay && above - box.height >= top) bottom = above;
    }
    return Math.max(0, Math.round(lowest - bottom));
  }

  // Looking once per frame also notices a dialog that opens, closes or goes away, and tabs that
  // come late or get higher, all before the browser paints.
  function loop() {
    frame = requestAnimationFrame(loop);
    follow();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== "F6" || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
      return;
    if (!region || isComposing(event)) return;
    event.preventDefault();
    if (event.repeat) return;
    follow();
    if (region.contains(document.activeElement)) {
      goBack();
      // There is no way back, such as to a row that is gone. At least the time goes on.
      const active = document.activeElement;
      if (isFocusable(active) && region.contains(active)) active.blur();
      return;
    }
    const from = focusedElement();
    region.focus({ preventScroll: true });
    origin = from;
  }

  function goBack() {
    const to = origin;
    origin = undefined;
    focused = undefined;
    focusOn(to);
  }

  function listen(region: HTMLElement) {
    listening = new AbortController();
    const { signal } = listening;
    const always = { capture: true, signal };
    document.addEventListener("keydown", onKeyDown, always);
    openings = new MutationObserver(() => {
      isBelow = true;
    });

    document.addEventListener(
      "pointerover",
      (event) => {
        const { pointerId, pointerType } = event;
        const isOn = event.composedPath().includes(region);
        // What a finger is on can be gone when it is lifted, together with an older toast.
        if (isOn && pointerType !== "mouse" && !pointers.has(pointerId)) {
          onRelease(event, () => hold(pointerId, false));
        }
        hold(pointerId, isOn);
      },
      always,
    );
    document.addEventListener(
      "pointerout",
      (event) => {
        if (!event.relatedTarget) hold(event.pointerId, false);
      },
      always,
    );

    // Pressing it leaves focus in a text field, and the on-screen keyboard open.
    region.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
    region.addEventListener(
      "focusin",
      ({ target, relatedTarget }) => {
        if (!focused && openings?.takeRecords().length) {
          // A dialog that opens again gives focus to the first button in it. Not to this one:
          // the next Enter would press what nobody has chosen.
          isBelow = true;
          (target as HTMLElement).blur();
          region.closest("dialog")?.focus();
          return;
        }
        if (!focused || (relatedTarget && !region.contains(relatedTarget as Node)))
          origin = isFocusable(relatedTarget) ? relatedTarget : undefined;
        focused = target as HTMLElement;
        count();
      },
      { signal },
    );
    // By then the browser knows what has focus.
    region.addEventListener("focusout", count, { signal });
  }

  function stop() {
    pause();
    listening?.abort();
    cancelAnimationFrame(frame);
    openings?.disconnect();
    isBelow = false;
    pointers.clear();
    takeBack?.();
    takeBack = undefined;
    toast = undefined;
    region = undefined;
    slot?.remove();
    if (focused && isFocusLost()) goBack();
    focused = undefined;
    for (const { dialog, origin } of covers) {
      dialog.addEventListener("close", () => isFocusLost() && focusOn(origin), { once: true });
    }
    covers = [];
    lift = 0;
  }

  return {
    slot: getSlot,
    /** Call it before the browser paints, for each new toast and each new tag. */
    show(next: OpenToast, tag: HTMLElement, place: HTMLElement | null) {
      pause();
      toast = next;
      // Each toast has its own card, so that a press on one never presses the next one.
      if (tag.firstElementChild) keepPresses(tag.firstElementChild);
      anchor = place ?? undefined;
      if (region !== tag) {
        region = tag;
        listen(tag);
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(loop);
      }
      const isHere = getSlot().isConnected;
      if (isHere) {
        getSlot().toggleAttribute(STILL, next.wasShown);
        next.wasShown = true;
        // The button that had focus is gone. The new one may do something else.
        if (focused && isFocusLost()) tag.focus({ preventScroll: true });
      }
      follow();
      if (isHere) say(next, tag);
      count();
    },
    /** Call it when there is none to show, or the tag goes away. */
    stop,
  };
}
