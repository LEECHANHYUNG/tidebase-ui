import { isTextField } from "./elements.ts";

/**
 * Presses at the same place that follow each other faster than this, in ms, are one gesture.
 * `detail` alone does not tell: it begins again after three, or once the mouse moves a little.
 */
const PAUSE = 500;
/** How far apart a finger or a mouse lands that means the same place, in px. */
const REACH = 40;
/** What has to wait longer than this, in ms, was pressed while the page stood still. */
const STILL = 50;

interface Press {
  /** Nothing if it came before this file did, as when a press has loaded it. */
  at?: { x: number; y: number };
  /** When anything was last heard of it. */
  time: number;
  /** It has begun before anyone could see what is there now, or goes on with one that has. */
  isLate: boolean;
  /** The one before it was late. */
  isAfterLate: boolean;
}

/** The last press. None if a key came after it: whoever uses a key has let go of the mouse. */
let last: Press | undefined;
/** These go together with a press. */
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);
/** A dialog has opened or closed, and nobody has pressed anything anew since then. */
let isWaiting = false;
/** When that was, and when it came on the screen: `Infinity` until it does. */
let changedAt = 0;
let paintedAt = 0;
let frame = 0;

function isSameGesture({ at, time }: Press, event: MouseEvent): boolean {
  if (event.timeStamp - Math.max(time, paintedAt) > PAUSE) return false;
  return !at || Math.hypot(event.clientX - at.x, event.clientY - at.y) <= REACH;
}

/**
 * The page can stand still while a dialog opens. Whoever presses meanwhile has not seen it yet,
 * but the press arrives once it is there. It still says when it began. After the dialog has
 * opened that is not enough: a test presses faster than the screen shows it, and means it.
 */
const isUnseen = ({ timeStamp }: Event) =>
  timeStamp < changedAt || (timeStamp < paintedAt && performance.now() - timeStamp > STILL);

/** Pressed from the keyboard, or by a script, `detail` is 0. */
const isLatePress = (event: MouseEvent) =>
  event.detail > 0 &&
  // Several fingers that had to wait can all be down before the first click comes.
  (isUnseen(event) ||
    (isWaiting &&
      last !== undefined &&
      // The system can be set to wait longer for the second half of a double click.
      ((last.isLate && isSameGesture(last, event)) || (last.isAfterLate && event.detail > 1))));

/** From the start: a dialog can come to the page only with the press that opens it. */
function listen() {
  const always = { capture: true };
  if (navigator.userActivation?.isActive)
    last = { time: performance.now(), isLate: true, isAfterLate: false };
  document.addEventListener(
    "pointerdown",
    (event) => {
      const isAfterLate = isWaiting && last?.isLate === true;
      last = {
        at: { x: event.clientX, y: event.clientY },
        time: event.timeStamp,
        isLate:
          isUnseen(event) || (isAfterLate && last !== undefined && isSameGesture(last, event)),
        isAfterLate,
      };
    },
    always,
  );
  document.addEventListener(
    "pointerup",
    (event) => {
      if (last)
        Object.assign(last, { at: { x: event.clientX, y: event.clientY }, time: event.timeStamp });
    },
    always,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.repeat) return;
      if (!MODIFIERS.has(event.key)) last = undefined;
      if (!(event.key === "Enter" || event.key === " ") || !isUnseen(event)) return;
      // It presses nothing there, and the rest of the text has a space missing without it.
      if (event.key === " " && isTextField(event.composedPath()[0] ?? null)) return;
      ignoreHeldKey();
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    always,
  );
  // Or else it moves focus, and the next Enter presses what nobody has chosen.
  document.addEventListener(
    "mousedown",
    (event) => isLatePress(event) && event.preventDefault(),
    always,
  );
  const ignore = (event: MouseEvent) => {
    if (!isLatePress(event)) return false;
    if (last) Object.assign(last, { time: event.timeStamp, isLate: true });
    event.preventDefault();
    event.stopImmediatePropagation();
    return true;
  };
  document.addEventListener(
    "click",
    (event) => {
      if (!ignore(event) && event.detail > 0) isWaiting = false;
    },
    always,
  );
  document.addEventListener("dblclick", ignore, always);
}
if (typeof document !== "undefined") listen();

/** Keys that press something, or close it. */
const PRESSES = new Set(["Enter", " ", "Escape"]);
let ignoring: AbortController | undefined;

/**
 * A key that is still down after it has moved focus, by choosing an item or by opening or
 * closing a dialog, must not press what has focus now, nor write into it. Firefox even clicks
 * a button when Space is let go. Without a key that is down, it ends with the next one.
 */
export function ignoreHeldKey(): AbortSignal {
  ignoring?.abort();
  const listening = new AbortController();
  ignoring = listening;
  const always = { capture: true, signal: listening.signal };
  const stop = () => listening.abort();
  document.addEventListener(
    "keydown",
    (event) => {
      if (!event.repeat) return stop();
      if (!PRESSES.has(event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    always,
  );
  document.addEventListener(
    "keyup",
    (event) => {
      if (!PRESSES.has(event.key)) return;
      event.preventDefault();
      stop();
    },
    always,
  );
  // Without `capture`, or every element that loses focus would end it.
  window.addEventListener("blur", stop, { signal: listening.signal });
  return listening.signal;
}

/** What is still to come of the press that opens or closes something must not press again. */
export function ignoreRestOfPress() {
  // The second half of the same key press, which clicks. It goes to what has focus by then.
  document.addEventListener(
    "keypress",
    (event) => PRESSES.has(event.key) && event.preventDefault(),
    { capture: true, signal: ignoreHeldKey() },
  );
  isWaiting = true;
  if (last) last.isLate = true;
}

/**
 * Other things are under the mouse, the finger and the keys now, such as a button that deletes.
 * Only a press that begins once they can be seen may press them, however often and fast someone
 * presses.
 */
export function ignoreLatePresses() {
  ignoreRestOfPress();
  changedAt = performance.now();
  paintedAt = Number.POSITIVE_INFINITY;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    paintedAt = performance.now();
  });
}
