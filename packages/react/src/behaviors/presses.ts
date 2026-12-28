/**
 * Taps at the same place that follow each other faster than this, in ms, are one gesture. Of a
 * mouse the browser says so itself, the way that the user has set it up.
 */
const PAUSE = 500;
/** How far apart a finger lands that means the same place, in px. */
const REACH = 40;

interface Press {
  /** Nothing if it came before this file did, as when a press has loaded it. */
  at?: { x: number; y: number };
  /** When anything was last heard of it. */
  time: number;
  /** It has begun before what is on the screen now, or goes on with one that has. */
  isLate: boolean;
  /** Another one came before it. */
  isNext: boolean;
}

/** The last press. None if a key came after it: whoever uses a key has let go of the mouse. */
let last: Press | undefined;
/** A dialog has opened or closed, and nobody has pressed anything anew since then. */
let isWaiting = false;

function isSameGesture({ at, time }: Press, event: MouseEvent): boolean {
  if (event.timeStamp - time > PAUSE) return false;
  return !at || Math.hypot(event.clientX - at.x, event.clientY - at.y) <= REACH;
}

/** Pressed from the keyboard, or by a script, `detail` is 0. */
const isLatePress = (event: MouseEvent) =>
  isWaiting &&
  event.detail > 0 &&
  last !== undefined &&
  // The second press of a double click, the third of a triple one, and so on.
  ((last.isLate && isSameGesture(last, event)) || (last.isNext && event.detail > 1));

/** From the start: a dialog can come to the page only with the press that opens it. */
function listen() {
  const always = { capture: true };
  if (navigator.userActivation?.isActive)
    last = { time: performance.now(), isLate: true, isNext: false };
  document.addEventListener(
    "pointerdown",
    (event) => {
      last = {
        at: { x: event.clientX, y: event.clientY },
        time: event.timeStamp,
        isLate:
          isWaiting &&
          event.pointerType !== "mouse" &&
          last !== undefined &&
          isSameGesture(last, event),
        isNext: last !== undefined,
      };
    },
    always,
  );
  document.addEventListener(
    "pointerup",
    (event) => {
      if (last) last.time = event.timeStamp;
    },
    always,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (!event.repeat) last = undefined;
    },
    always,
  );
  // Or else it moves focus, and the next Enter presses what nobody has chosen.
  document.addEventListener(
    "mousedown",
    (event) => isLatePress(event) && event.preventDefault(),
    always,
  );
  document.addEventListener(
    "click",
    (event) => {
      if (!isLatePress(event)) {
        if (event.detail > 0) isWaiting = false;
        return;
      }
      if (last) last.time = event.timeStamp;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    always,
  );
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

/**
 * Other things are under the mouse, the finger and the keys now, such as a button that deletes.
 * Only a press that begins from here on may press them, however often and fast someone presses.
 */
export function ignoreLatePresses() {
  // The second half of the same key press, which clicks. It goes to what has focus by then.
  document.addEventListener(
    "keypress",
    (event) => PRESSES.has(event.key) && event.preventDefault(),
    { capture: true, signal: ignoreHeldKey() },
  );
  isWaiting = true;
  if (last) last.isLate = true;
}
