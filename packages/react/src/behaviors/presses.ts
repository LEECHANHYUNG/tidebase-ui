import { isTextField } from "./elements.ts";

/**
 * Presses at the same place that follow each other faster than this, in ms, are one gesture.
 * So is the same key again. `detail` alone does not tell: it begins again after three, or once
 * the mouse moves a little.
 */
const PAUSE = 500;
/**
 * For how long, in ms, presses that do nothing can follow one that did something. Whoever goes
 * on after that means what is there now, such as a button that adds one each time.
 */
const LIMIT = 1000;
/** How far apart a finger or a mouse lands that means the same place, in px. */
const REACH = 40;
/** What has to wait longer than this, in ms, was pressed while the page stood still. */
const STILL = 50;

interface Press {
  /** When anything was last heard of it. */
  time: number;
  /** When the last one of its gesture that was not ignored has ended. */
  counted: number;
  /** Where its gesture has begun. Nothing for the page. */
  on: EventTarget | undefined;
  /** The one before it, if that was not long ago. */
  before: (Press & { isLate?: boolean }) | undefined;
  isIgnored: boolean;
}

interface PointerPress extends Press {
  /** Nothing if it came before this file did, as when a press has loaded it. */
  pointer: number | undefined;
  /** Where it has begun and ended, as far as that is known. */
  at: { x: number; y: number }[];
  /**
   * It has begun before anyone could see what a dialog has changed, or goes on with one that
   * has. It presses nothing, wherever that is and however long it goes on.
   */
  isLate: boolean;
  /** It has clicked, and nothing more comes of it. */
  isOver: boolean;
}

/** The last press. None if a key came after it: whoever uses a key has let go of the mouse. */
let last: PointerPress | undefined;
let lastKey: (Press & { key: string }) | undefined;
/** These go together with a press. */
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);
/** Keys that press something. */
const PRESSES = new Set(["Enter", " "]);
/** Keys that press something, or close it. */
const HELD = new Set([...PRESSES, "Escape"]);

/** When a dialog has last opened or closed, and when that came on the screen. */
let changedAt = 0;
/** `Infinity` until it does. */
let paintedAt = 0;
let frame = 0;

const places = new WeakSet<EventTarget>();
const placeOf = (event: Event) => event.composedPath().find((it) => places.has(it));

/**
 * For what comes and goes above the page, such as a toast. Only a press that has begun on this
 * very element can press what is in there, and such a press cannot press anything else once the
 * element is gone, however fast someone presses twice.
 */
export function keepPresses(element: Element) {
  places.add(element);
}

const pointOf = ({ clientX: x, clientY: y }: MouseEvent) => ({ x, y });

function isSameGesture({ at, time }: PointerPress, event: MouseEvent): boolean {
  if (event.timeStamp - Math.max(time, paintedAt) > PAUSE) return false;
  const { x, y } = pointOf(event);
  return at.length === 0 || at.some((it) => Math.hypot(x - it.x, y - it.y) <= REACH);
}

/**
 * The page can stand still while a dialog opens. Whoever presses meanwhile has not seen it yet,
 * but the press arrives once it is there. It still says when it began. After the dialog has
 * opened that is not enough: a test presses faster than the screen shows it, and means it.
 */
const isUnseen = ({ timeStamp }: Event) =>
  timeStamp < changedAt || (timeStamp < paintedAt && performance.now() - timeStamp > STILL);

function ignore(event: Event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/**
 * Runs once when the finger or the mouse of `event` is let go. A finger stays with what it began
 * on. Once that is off the page, nothing else hears of the end.
 */
export function onRelease(event: PointerEvent, listener: (time: number) => void) {
  const listening = new AbortController();
  const always = { capture: true, signal: listening.signal };
  const stop = (end: Event) => {
    listening.abort();
    listener(end.timeStamp);
  };
  for (const target of [window, event.target as EventTarget]) {
    for (const type of ["pointerup", "pointercancel"]) {
      target.addEventListener(
        type,
        (end) => (end as PointerEvent).pointerId === event.pointerId && stop(end),
        always,
      );
    }
    for (const type of ["touchend", "touchcancel"]) {
      target.addEventListener(
        type,
        (end) => (end as TouchEvent).touches.length === 0 && stop(end),
        always,
      );
    }
  }
}

function begin(event: Event, previous: Press | undefined, isSame: boolean): Press {
  const [time, place] = [event.timeStamp, placeOf(event)];
  const before = previous && time - previous.counted <= LIMIT ? previous : undefined;
  // Or else each one would keep all that came before it.
  if (before) before.before = undefined;
  const on = before && isSame ? before.on : place;
  const isIgnored = on !== place;
  return { time, counted: before && isIgnored ? before.counted : time, on, before, isIgnored };
}

function hear(press: Press & { isLate?: boolean }, time: number) {
  press.time = time;
  if (!press.isIgnored && !press.isLate) press.counted = time;
}

function onPointerDown(event: PointerEvent) {
  const isSame = last !== undefined && isSameGesture(last, event);
  const press: PointerPress = {
    ...begin(event, last, isSame),
    pointer: event.pointerId,
    at: [pointOf(event)],
    isLate: isUnseen(event) || (isSame && last?.isLate === true),
    isOver: false,
  };
  // However long ago, the next click can still say that the two are one.
  if (last?.isLate) {
    last.before = undefined;
    press.before = last;
  }
  if (press.isLate && last) press.counted = last.counted;
  last = press;
  onRelease(event, (time) => hear(press, time));
  if (press.isIgnored) ignore(event);
}

function onPointerUp(event: PointerEvent) {
  if (!last || (last.pointer ?? event.pointerId) !== event.pointerId) return;
  last.time = event.timeStamp;
  last.at.push(pointOf(event));
  // Whoever has heard the start, such as of dragging, also has to hear the end.
  if (last.isIgnored) ignore(event);
}

function onMouse(event: MouseEvent) {
  // From the keyboard, a screen reader or a script, `detail` is 0 or there was no press.
  if (event.detail === 0) return;
  // Several fingers that had to wait can all be down before the first click comes.
  const isLate = isUnseen(event);
  if (isLate && last) last.isLate = true;
  if (!isLate && (!last || !isSameGesture(last, event))) return;
  if (last) {
    last.time = event.timeStamp;
    if (event.type === "click") last.isOver = true;
    // The system can be set to wait longer for the second half of a double click.
    const { before } = last;
    if (event.detail > 1 && before) {
      if (last.on !== before.on) last.counted = before.counted;
      last.on = before.on;
      if (before.isLate) last.isLate = true;
    }
    if (last.on !== placeOf(event)) {
      last.isIgnored = true;
      ignore(event);
      return;
    }
    if (!last.isLate) return;
  }
  // Or else it moves focus, and the next Enter presses what nobody has chosen. What only listens,
  // such as for a finger, still hears that it has begun.
  if (event.type === "mousedown") event.preventDefault();
  else ignore(event);
}

/**
 * The browser itself closes a dialog with `closedby="any"` for a press outside of it. It asks
 * before the click, and with Escape only after the key, which has ended the press by then.
 */
function onCancel(event: Event) {
  if (!(event.target instanceof HTMLDialogElement) || !last || last.isOver) return;
  if (!last.isIgnored && !last.isLate) return;
  if (event.timeStamp - last.time <= PAUSE) ignore(event);
}

function onKey(event: KeyboardEvent) {
  const { key, type, repeat, timeStamp: time } = event;
  if (type === "keydown") {
    if (!repeat && !MODIFIERS.has(key)) last = undefined;
    const isSame = lastKey?.key === key;
    if (!isSame || !repeat) {
      lastKey = {
        key,
        ...begin(event, lastKey, isSame && time - (lastKey?.time ?? 0) <= PAUSE),
      };
    }
  }
  if (lastKey?.key !== key || !PRESSES.has(key)) return;
  // A space that is typed presses nothing, and the text has one missing without it.
  const isTyped = key === " " && isTextField(event.composedPath()[0] ?? null);
  if (type === "keydown" && !repeat && isUnseen(event) && !isTyped) {
    lastKey.isIgnored = true;
    ignoreHeldKey();
    ignore(event);
    return;
  }
  // One that is held down is a single press, however long that takes.
  hear(lastKey, time);
  // Firefox clicks a button when Space is let go, whatever was done to the start.
  if (lastKey.on !== placeOf(event)) ignore(event);
}

/** From the start: the press that brings something to the page comes before it. */
function listen() {
  const always = { capture: true };
  if (navigator.userActivation?.isActive) {
    const now = performance.now();
    const [on, before] = [undefined, undefined];
    const press = { time: now, counted: now, on, before, isIgnored: false };
    last = { ...press, pointer: undefined, at: [], isLate: false, isOver: false };
  }
  document.addEventListener("pointerdown", onPointerDown, always);
  document.addEventListener("pointerup", onPointerUp, always);
  for (const type of ["mousedown", "click", "dblclick"] as const) {
    document.addEventListener(type, onMouse, always);
  }
  document.addEventListener("cancel", onCancel, always);
  document.addEventListener("mouseup", (event) => last?.isIgnored && ignore(event), always);
  for (const type of ["keydown", "keypress", "keyup"] as const) {
    document.addEventListener(type, onKey, always);
  }
}
if (typeof document !== "undefined") listen();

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
      if (!HELD.has(event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    always,
  );
  document.addEventListener(
    "keyup",
    (event) => {
      if (!HELD.has(event.key)) return;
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
  document.addEventListener("keypress", (event) => HELD.has(event.key) && event.preventDefault(), {
    capture: true,
    signal: ignoreHeldKey(),
  });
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
  // That runs before the browser draws, and what else there is in the frame can take long. A
  // message comes right after it.
  const id = requestAnimationFrame(() => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      if (id === frame) paintedAt = performance.now();
    };
    port2.postMessage(0);
  });
  frame = id;
}
