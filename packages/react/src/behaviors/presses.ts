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

interface Press {
  /** When anything was last heard of it. */
  time: number;
  /** When the last one of its gesture that was not ignored has ended. */
  counted: number;
  /** Where its gesture has begun. Nothing for the page. */
  on: EventTarget | undefined;
  /** The one before it, if that was not long ago. */
  before: Press | undefined;
  isIgnored: boolean;
}

interface PointerPress extends Press {
  pointer: number;
  at: { x: number; y: number };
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

function isSameGesture({ at, time }: PointerPress, event: MouseEvent): boolean {
  if (event.timeStamp - time > PAUSE) return false;
  return Math.hypot(event.clientX - at.x, event.clientY - at.y) <= REACH;
}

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

function hear(press: Press, time: number) {
  press.time = time;
  if (!press.isIgnored) press.counted = time;
}

function onPointerDown(event: PointerEvent) {
  const press: PointerPress = {
    ...begin(event, last, last !== undefined && isSameGesture(last, event)),
    pointer: event.pointerId,
    at: { x: event.clientX, y: event.clientY },
    isOver: false,
  };
  last = press;
  onRelease(event, (time) => hear(press, time));
  if (press.isIgnored) ignore(event);
}

function onMouse(event: MouseEvent) {
  // From the keyboard, a screen reader or a script, `detail` is 0 or there was no press.
  if (event.detail === 0 || !last || !isSameGesture(last, event)) return;
  if (event.type === "click") last.isOver = true;
  // The system can be set to wait longer for the second half of a double click.
  const { before } = last;
  if (event.detail > 1 && before) {
    if (last.on !== before.on) last.counted = before.counted;
    last.on = before.on;
  }
  if (last.on === placeOf(event)) return;
  last.isIgnored = true;
  ignore(event);
}

/**
 * The browser itself closes a dialog with `closedby="any"` for a press outside of it. It asks
 * before the click, and with Escape only after the key, which has ended the press by then.
 */
function onCancel(event: Event) {
  if (!(event.target instanceof HTMLDialogElement) || !last?.isIgnored || last.isOver) return;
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
  // One that is held down is a single press, however long that takes.
  hear(lastKey, time);
  // Firefox clicks a button when Space is let go, whatever was done to the start.
  if (lastKey.on !== placeOf(event)) ignore(event);
}

/** From the start: the press that brings something to the page comes before it. */
function listen() {
  const always = { capture: true };
  document.addEventListener("pointerdown", onPointerDown, always);
  for (const type of ["mousedown", "click", "dblclick"] as const) {
    document.addEventListener(type, onMouse, always);
  }
  document.addEventListener("cancel", onCancel, always);
  // Whoever has heard the start, such as of dragging, also has to hear the end.
  document.addEventListener(
    "pointerup",
    (event) => last?.isIgnored && last.pointer === event.pointerId && ignore(event),
    always,
  );
  document.addEventListener("mouseup", (event) => last?.isIgnored && ignore(event), always);
  for (const type of ["keydown", "keypress", "keyup"] as const) {
    document.addEventListener(type, onKey, always);
  }
}
if (typeof document !== "undefined") listen();
