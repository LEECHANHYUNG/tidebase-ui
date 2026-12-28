/**
 * Presses at the same place that follow each other faster than this, in ms, are one gesture.
 * So is the same key again. `detail` alone does not tell: it begins again after three, or once
 * the mouse moves a little.
 */
const PAUSE = 500;
/** How far apart a finger or a mouse lands that means the same place, in px. */
const REACH = 40;

interface Press {
  pointer: number;
  at: { x: number; y: number };
  /** When anything was last heard of it. */
  time: number;
  /** Where its gesture has begun. Nothing for the page. */
  on: EventTarget | undefined;
  /** Where the one before it has begun. */
  before: EventTarget | undefined;
  isIgnored: boolean;
}

/** The last press. None if a key came after it: whoever uses a key has let go of the mouse. */
let last: Press | undefined;
let lastKey: { key: string; time: number; on: EventTarget | undefined } | undefined;
/** These go together with a press. */
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta"]);
/** Keys that press something. */
const PRESSES = new Set(["Enter", " "]);

const places = new WeakSet<EventTarget>();
const placeOf = (event: Event) => event.composedPath().find((it) => places.has(it));

/**
 * For what comes and goes above the page, such as a toast. Only a press that has begun on this
 * very element can press what is in there, and such a press cannot press anything else once the
 * element is gone, however often and fast someone presses.
 */
export function keepPresses(element: Element) {
  places.add(element);
}

function isSameGesture({ at, time }: Press, event: MouseEvent): boolean {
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

function onPointerDown(event: PointerEvent) {
  const place = placeOf(event);
  const on = last && isSameGesture(last, event) ? last.on : place;
  const press: Press = {
    pointer: event.pointerId,
    at: { x: event.clientX, y: event.clientY },
    time: event.timeStamp,
    on,
    before: last ? last.on : place,
    isIgnored: on !== place,
  };
  last = press;
  onRelease(event, (time) => {
    press.time = time;
  });
  if (press.isIgnored) ignore(event);
}

function onMouse(event: MouseEvent) {
  // From the keyboard, a screen reader or a script, `detail` is 0 or there was no press.
  if (event.detail === 0 || !last || !isSameGesture(last, event)) return;
  // The system can be set to wait longer for the second half of a double click.
  if (event.detail > 1) last.on = last.before;
  if (last.on === placeOf(event)) return;
  last.isIgnored = true;
  ignore(event);
}

function onKey(event: KeyboardEvent) {
  const { key, type, repeat, timeStamp: time } = event;
  if (type === "keydown") {
    if (!repeat && !MODIFIERS.has(key)) last = undefined;
    const goesOn = lastKey?.key === key && (repeat || time - lastKey.time <= PAUSE);
    lastKey = { key, time, on: goesOn ? lastKey?.on : placeOf(event) };
  }
  if (lastKey?.key !== key || !PRESSES.has(key)) return;
  lastKey.time = time;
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
