import { flushSync } from "react-dom";

/** What the browser itself can find wrong with a value, by its name in `ValidityState`. */
export type Problem = Exclude<keyof ValidityState, "valid" | "customError">;

/** The first one that is true and has a message is the one that shows. */
const PROBLEMS: Problem[] = [
  "badInput",
  "valueMissing",
  "typeMismatch",
  "patternMismatch",
  "tooLong",
  "tooShort",
  "rangeUnderflow",
  "rangeOverflow",
  "stepMismatch",
];

export type ErrorMessages = { [Name in Problem]?: string | undefined };

type FormTag = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** One field of a form, as the code below sees it. */
export interface Control {
  /**
   * The tag that the browser checks and sends. Not `type="hidden"`: the browser does not
   * check that.
   */
  readonly input: FormTag;
  /**
   * Takes focus when there is an error. For most controls the same tag as `input`. An
   * `<Activity>` that hides the control takes it away.
   */
  readonly target: HTMLElement | null;
  /** Can it show a message? Without a `Field` the browser shows its own, in a bubble. */
  readonly hasPlace: boolean;
  readonly errorMessages: ErrorMessages | undefined;
  /** Runs the function of the product with the value as it is right now. */
  validate(): string | undefined;
  /** The error that shows now. The answer of a server is not one of them. */
  error: string | undefined;
  /** Tells React about `error`. */
  draw(): void;
  /**
   * Call it right before React draws, and what the user did stays on the page until `letGo`,
   * unless the product has another value by now. Returns whether there is anything to keep.
   */
  keep(): boolean;
  letGo(): void;
  /** Runs `onDraw` when React draws the next time, and changes nothing. */
  probe(onDraw: () => void): void;
  /** Has screen readers say `error`, until `draw` or the next time. */
  say(): void;
  /** The value is another one now, so what a server said about the old one is over. */
  changed(): void;
  /** The form is on its way, and the server will have something new to say. */
  sent(): void;
  /** Has the form been sent, without an answer so far? */
  isWaiting(): boolean;
}

/** Every control on the page, in no order. */
const controls = new Set<Control>();

/**
 * What these show is only kept because another form is sent. The product may never take it, so
 * no error comes or goes with it.
 */
const borrowed = new Set<Control>();

/** Every reset whose errors are not taken back yet, and what was checked since then. */
const resets = new Map<Event, Set<Control>>();

/** Hears of every control that goes away while `checkAll` draws, right before it does. */
let onLeave: ((control: Control) => void) | undefined;

/**
 * Checks a control when its form is sent, shows what is wrong, and checks it again while an
 * error shows. Returns a function that stops all of it.
 *
 * It never calls `setCustomValidity`. What that sets stays until someone takes it back, and
 * a value can change in ways that nobody hears of: by code, by a reset, through another
 * field. The browser would then refuse to send a form that is fine. Here the function of
 * the product runs at the moment of sending, so there is nothing that could be old.
 */
export function watch(control: Control): () => void {
  const view = control.input.ownerDocument.defaultView ?? window;
  controls.add(control);
  // The way down from the window comes before every handler of React and of the product.
  // Adding the same function again does nothing.
  view.addEventListener("submit", onSubmit, true);
  view.addEventListener("invalid", onInvalid, true);
  view.addEventListener("input", onInput, true);
  view.addEventListener("reset", onReset, true);
  view.addEventListener("reset", onResetEnd);
  return () => {
    onLeave?.(control);
    controls.delete(control);
    if (controls.size > 0) return;
    view.removeEventListener("submit", onSubmit, true);
    view.removeEventListener("invalid", onInvalid, true);
    view.removeEventListener("input", onInput, true);
    view.removeEventListener("reset", onReset, true);
    view.removeEventListener("reset", onResetEnd);
  };
}

/**
 * Checks a control again if it shows an error. The error can only change or go away. It
 * stays when the function of the product throws: that is a bug, but nothing is being sent
 * now, so it must neither take the page down nor keep other fields from being checked.
 */
export function recheck(control: Control): void {
  if (control.error === undefined || borrowed.has(control)) return;
  let error: string | undefined;
  try {
    error = findError(control);
  } catch (bug) {
    reportError(bug);
    return;
  }
  show(control, error);
}

function findError(control: Control): string | undefined {
  const { input, errorMessages } = control;
  // Nobody can fix a field that is disabled or read-only, so the browser skips it too.
  if (!input.willValidate) return undefined;
  if (input.validity.valid) return control.validate() || undefined;
  if (!control.hasPlace) return undefined;
  const named = PROBLEMS.find((it) => input.validity[it] && errorMessages?.[it]);
  return (named && errorMessages?.[named]) || input.validationMessage;
}

function show(control: Control, error: string | undefined): void {
  if (control.error === error) return;
  control.error = error;
  control.draw();
}

/** Every control of a form, also those that only name it with `form="id"`. */
const controlsOf = (form: HTMLFormElement | null) =>
  form
    ? [...controls]
        .filter(({ input }) => input.form === form)
        .sort((one, other) => (isBefore(one.target, other.target) ? -1 : 1))
    : [];

const isBefore = (one: Element | null, other: Element | null) =>
  one !== null &&
  other !== null &&
  (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

/**
 * Shows what is wrong with all of them, and returns the first one with an error. It is on
 * the page before focus gets there, or else screen readers would read the field without it.
 *
 * The product can set a value and send the form in the same function. So what it has set is
 * drawn first, and that is what is checked and sent. It can also send the form before it takes
 * what the user did. That has to survive the drawing, and `keep` sees to it.
 *
 * `find` runs again after the drawing, because fields can come and go with it. One that an
 * `<Activity>` has just hidden is still sent, with the value from before. It counts as well.
 */
function checkAll(find: () => Control[]): Control | undefined {
  const kept: Control[] = [];
  try {
    const { canDraw, hidden } = drawNow(find(), kept);
    // Those that show come first: focus can only go to one of them.
    const errors = new Map(find().map((it) => [it, findError(it)]));
    for (const [control, check] of hidden) errors.set(control, check());
    for (const [event, checked] of resets) {
      // While the event is still on its way, the values from before are there.
      if (event.eventPhase !== Event.NONE) continue;
      for (const control of errors.keys()) checked.add(control);
    }
    const draw = () => {
      for (const [control, error] of errors) show(control, error);
    };
    const first = [...errors].find(([, error]) => error !== undefined)?.[0];
    if (first && canDraw) flushSync(draw);
    else draw();
    return first;
  } finally {
    // Everyone who reads the form does that before the browser starts another task: the product
    // in `onSubmit`, React for an action, and the browser itself, which reads it last. A microtask
    // is too early. If the user has pressed the button, they run after every single listener, and
    // this one is the first. No event can tell either, as the product can stop each of them.
    if (kept.length > 0) {
      setTimeout(() => {
        const waiting = kept.filter((it) => borrowed.delete(it));
        letGo(kept);
        // If the product has taken it, letting go has drawn nothing.
        for (const control of waiting) if (controls.has(control)) recheck(control);
      });
    }
  }
}

/** The page shows the values of the product again. */
const letGo = (kept: Control[]) =>
  flushSync(() => {
    for (const control of kept) control.letGo();
  });

/**
 * Draws what the product has set so far. In an effect React cannot do that: it warns, and draws
 * later. `canDraw` says whether it could, so that nobody asks again and it warns once.
 *
 * `hidden` are the controls that are no longer there for React, but still for the form. React
 * empties their refs, so each was checked right before that.
 */
function drawNow(all: Control[], kept: Control[]) {
  let hasDrawn = false;
  const [some] = all;
  const left = new Map<Control, { input: FormTag; check: () => string | undefined }>();
  onLeave = (control) => {
    if (all.includes(control))
      left.set(control, { input: control.input, check: checkNow(control) });
  };
  try {
    flushSync(() => {
      // This draws the other forms of the page as well, and they are not to lose anything.
      for (const control of controls) {
        if (!control.keep()) continue;
        kept.push(control);
        if (!all.includes(control)) borrowed.add(control);
      }
      some?.probe(() => {
        hasDrawn = true;
      });
    });
  } finally {
    onLeave = undefined;
  }
  return {
    // One that is gone was not drawn, but only drawing can take it away.
    canDraw: hasDrawn || !some || !controls.has(some),
    hidden: [...left]
      .filter(([, { input }]) => input.isConnected)
      .map(([control, { check }]) => [control, check] as const),
  };
}

/**
 * Checks at once, and says later what came of it. While React draws, a bug in a function of the
 * product would take the page down.
 */
function checkNow(control: Control): () => string | undefined {
  try {
    const error = findError(control);
    return () => error;
  } catch (bug) {
    return () => {
      throw bug;
    };
  }
}

/**
 * Moves focus there, and screen readers read the error with the field. After Enter in the
 * field itself focus is there already, nothing moves, and they would stay silent.
 *
 * Safari on an iPhone leaves scrolling to the keyboard that comes up, and none does for a
 * control that is a button. The CSS of a control says how much around it has to be seen as
 * well.
 */
function goTo(control: Control): void {
  const { target } = control;
  if (!target) return;
  if (target.ownerDocument.activeElement === target) control.say();
  else target.focus();
  target.scrollIntoView({ block: "nearest" });
}

/**
 * The browser found nothing wrong and is about to send the form. If the product does, this
 * looks as if the browser had: nobody hears of the event.
 */
function onSubmit(event: Event): void {
  const { target: form, submitter } = event as SubmitEvent;
  if ((form as Element).localName !== "form") return;
  const find = () => controlsOf(form as HTMLFormElement);
  const isUnchecked =
    (form as HTMLFormElement).noValidate ||
    (submitter as HTMLButtonElement | null)?.formNoValidate === true;
  const stop = () => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  let first: Control | undefined;
  try {
    first = isUnchecked ? undefined : checkAll(find);
  } catch (error) {
    // A bug in a function of the product. Nobody knows whether the values are fine.
    stop();
    throw error;
  }
  if (!first) {
    for (const control of find()) control.sent();
    return;
  }
  stop();
  goTo(first);
}

/**
 * The browser found something wrong. It sends one event to each field, in the order of the
 * page, and then puts its bubble on the first one whose event nobody has stopped. So the
 * event for the first field decides everything: all errors show at once, and focus goes to
 * the first, whether it belongs to tidebase or not.
 */
function onInvalid(event: Event): void {
  const input = event.target as FormTag;
  const own = [...controls].find((it) => it.input === input && it.hasPlace);
  const find = () => controlsOf(input.form);
  if (input === firstInvalid(input.form)) {
    const first = checkAll(find);
    // The browser goes to a field of the product in front of ours by itself. A hidden tag of
    // ours can be in front of its own target, and then nobody else would go anywhere.
    if (first && (own || !isBefore(input, first.target))) goTo(first);
  } else if (own && own.error === undefined) {
    // Not part of sending a form: the product called `reportValidity()` on this one tag.
    if (checkAll(() => (controls.has(own) ? [own] : []))) goTo(own);
  }
  if (own || find().some(({ error, target }) => error !== undefined && isBefore(target, input))) {
    event.preventDefault();
  }
}

/** Also finds elements of the product that take part in forms. */
const firstInvalid = (form: HTMLFormElement | null) =>
  form && [...form.elements].find((it) => it.localName !== "fieldset" && it.matches(":invalid"));

function onInput(event: Event): void {
  const input = event.target as FormTag;
  for (const control of controls) if (control.input === input) control.changed();
  // One field can depend on another, so every error of the form is checked again. By then
  // the product has heard of the new value, and React has drawn what comes of it.
  setTimeout(() => {
    for (const control of controls) {
      if (control.input === input || (input.form && control.input.form === input.form)) {
        recheck(control);
      }
    }
  });
}

/** It arrives before the values change, and the product can still stop it. */
function onReset(event: Event): void {
  const form = event.target as HTMLFormElement;
  const all = controlsOf(form);
  // React resets a form by itself once its action is done, in the same moment in which the
  // answer of the server arrives. That answer has to stay. A control outside of the form
  // cannot know what it is waiting for, so there it stays in any case.
  const old = all.filter((it) => form.contains(it.input) && !it.isWaiting());
  // The product can send the form right after this. An error of that is about the value that
  // is back, and without it nobody would know why the form was not sent.
  const checked = new Set<Control>();
  resets.set(event, checked);
  setTimeout(() => {
    resets.delete(event);
    if (event.defaultPrevented) return;
    for (const control of all) if (!checked.has(control)) show(control, undefined);
    for (const control of old) control.changed();
  });
}

/**
 * The same event on its way back up, when it is known whether the product has stopped it. The
 * values change right after this, to what React has drawn. That must not be what is only kept
 * because another form was sent, or this form would send it after all.
 */
function onResetEnd(event: Event): void {
  if (event.defaultPrevented) return;
  const waiting = controlsOf(event.target as HTMLFormElement).filter((it) => borrowed.delete(it));
  if (waiting.length > 0) letGo(waiting);
}
