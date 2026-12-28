"use client";

import {
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useEffect,
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { createRovingFocus, createSelection } from "./behaviors/index.ts";
import * as chip from "./chip.css.ts";
import { ChipContent } from "./chip.tsx";
import { createReactParts, type PropsOf } from "./create-react-parts.tsx";
import { FieldContext, useFieldControl } from "./field-control.ts";
import { join } from "./join.ts";
import * as styles from "./segmented-control.css.ts";
import type { ErrorMessages } from "./validation.ts";
import { watchReset } from "./watch-reset.ts";

interface Options {
  value: string | undefined;
  defaultValue: string | undefined;
  onValueChange(value: string): void;
  disabled: boolean;
  readOnly: boolean;
  required: boolean;
}

const segmented = createReactParts(
  "SegmentedControl",
  (_id, { value, defaultValue = "", disabled, readOnly, required }: Options) =>
    createSelection({
      role: "radiogroup",
      name: { from: "element" },
      items: createRovingFocus({
        itemRole: "radio",
        keys: "both",
        // Radios have neither key, and Home would change the value without a word.
        homeAndEnd: false,
        disabledItems: "skip",
      }),
      value: value ?? defaultValue,
      disabled,
      readOnly,
      required,
    }),
  (selection, { value, defaultValue: _, ...settings }) =>
    selection.update({
      ...(value !== undefined && { value }),
      controlled: value !== undefined,
      ...settings,
    }),
);
const Group = segmented.part("group", "div");
const Item = segmented.part("item", "button");

interface OwnProps extends Omit<PropsOf<typeof Group>, "defaultValue" | "onChange"> {
  /**
   * How the items lie. `segments` are next to each other and equally wide. `chips` are as
   * wide as their text, on as many lines as they need.
   * @default "segments"
   */
  variant?: "segments" | "chips" | undefined;
  /**
   * Runs once each time the user chooses another item, with its value. The arrow keys choose
   * every item that they move to.
   */
  onValueChange?: ((value: string) => void) | undefined;
  /** The name under which a form sends the value. */
  name?: string | undefined;
  /** The `id` of the form it belongs to, if it is not inside of it. */
  form?: string | undefined;
  /**
   * Takes all items out of use. A form does not send the value.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Shows the value without letting anyone change it. It can still have focus, and a form
   * sends it.
   * @default false
   */
  readOnly?: boolean | undefined;
  /**
   * Says that an answer is needed. One item is always chosen, so this stops a form only when
   * the value of that item is empty, or when the item is not on the page.
   * @default false
   */
  required?: boolean | undefined;
  /**
   * Checks the value when the form is sent, and on every change while an error shows. Return
   * what is wrong, or nothing. It needs a `Field` around it. The server has to check as well.
   */
  validate?: ((value: string) => string | undefined) | undefined;
  /**
   * Replaces the messages of the browser. Only `valueMissing` can come up here. It needs a
   * `Field` around it.
   */
  errorMessages?: ErrorMessages | undefined;
  /** The items, each a `<SegmentedControlItem>`. */
  children: ReactNode;
  /** Receives the `<div>` around the items. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/** One of them has to be there, because one item is always chosen. */
type Chosen =
  | {
      /**
       * The value of the chosen item, when the product keeps it. Change it in
       * `onValueChange`, or no other item can be chosen.
       */
      value: string;
      defaultValue?: undefined;
    }
  | {
      value?: undefined;
      /**
       * The value of the item that is chosen at first, and again after a form is reset. From
       * then on the component keeps it.
       */
      defaultValue: string;
    };

export type SegmentedControlProps = OwnProps & Chosen;

/** Radios that look like buttons. One of them is always chosen. */
export function SegmentedControl({
  value,
  defaultValue,
  onValueChange,
  disabled = false,
  readOnly = false,
  required = false,
  ...props
}: SegmentedControlProps) {
  /** What the user chose last, until it is drawn. */
  const chosen = useRef<string>(undefined);
  const [entry] = useState(createEntry);
  return (
    <segmented.Root
      options={{
        value,
        defaultValue,
        onValueChange(next) {
          // Going back to the one that still shows takes back what was on its way.
          chosen.current = next === value ? undefined : next;
          entry.ask(next, () => onValueChange?.(next));
        },
        disabled,
        readOnly,
        required,
      }}
    >
      <Radios
        {...props}
        chosen={chosen}
        entry={entry}
        held={value}
        initial={value === undefined ? defaultValue : undefined}
        state={{ disabled, readOnly, required }}
      />
    </segmented.Root>
  );
}

/** What was drawn last, also while it is hidden. */
interface Drawn {
  selection: { value(): string; update(changes: { value: string }): void };
  /** The value, when the product keeps it. */
  held: string | undefined;
  /** What a reset goes back to. Missing when the product keeps the value. */
  initial: string | undefined;
}

/**
 * What the form has of the control. It is the value that shows, with one exception: while the
 * product hears of another one, the form has that already, as with the radios of the browser.
 * React only draws it afterwards, so this writes it into the tag by hand.
 *
 * The tag has two options. `first` is what a reset goes back to, and the browser does that by
 * itself, in the middle of `form.reset()` and only if nobody stops it. Every other value is in
 * `other`. So the tag also tells whether there was a reset that the rest has yet to follow.
 *
 * An `<Activity>` can hide the control. The form still sends the value, but React runs no
 * effect then, nothing hears of the selection, and refs are empty. So this keeps the tag, and
 * what it listens to does not end with an effect.
 */
function createEntry() {
  const select: RefObject<HTMLSelectElement | null> = { current: null };
  let first: HTMLOptionElement | undefined;
  let other: HTMLOptionElement | undefined;
  /** The one that was chosen here last. `undefined` if there was no value. */
  let last: HTMLOptionElement | undefined;
  let drawn: Drawn | undefined;
  /** The product hears of a new value now. `held` is the one from before. */
  let asking: { held: string | undefined } | undefined;
  let observer: MutationObserver | undefined;
  let checkAgain = () => {};
  let stopListening: (() => void) | undefined;

  /** Without an item for it a value is not sent, as with the radios of the browser. */
  function hasItem(value: string) {
    const items = select.current?.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]');
    // Without any item they may still be on their way.
    return !items?.length || [...items].some((it) => it.dataset.value === value);
  }

  /** Without a `value` nothing is sent, and `required` stops the form. */
  function choose(value: string | undefined) {
    if (!select.current || !first || !other) return;
    last = value === undefined ? undefined : other;
    if (value === first.value && !first.disabled) last = first;
    if (value !== undefined && last === other) other.value = value;
    // An empty value is no answer for `required`, but only in the option at the top.
    const top = last === other && value === "" ? other : first;
    // Only if it has to: the observer hears of it.
    if (select.current.options[0] !== top) select.current.prepend(top);
    if (last) last.selected = true;
    else select.current.selectedIndex = -1;
  }

  /** Has the form been reset, without the selection knowing of it? */
  const isReset = () => drawn?.held === undefined && last !== first && first?.selected === true;

  /** Has the form hold what shows, and go back to the right value with a reset. */
  function write() {
    if (!drawn || !first) return;
    const { selection, held, initial = "" } = drawn;
    // The product has not answered yet.
    if (asking && held !== undefined && held === asking.held) return;
    const start = held ?? initial;
    const isThere = hasItem(start);
    // One that is disabled is not sent. Only if it says so itself does a reset still choose it.
    first.disabled = !isThere;
    first.defaultSelected = true;
    const text = isThere ? start : "";
    if (first.value !== text) first.value = text;
    const value = held ?? selection.value();
    choose(hasItem(value) ? value : undefined);
  }

  /** Follows a reset, and goes back to what shows. */
  function settle() {
    if (isReset()) drawn?.selection.update({ value: drawn.initial ?? "" });
    write();
  }

  /** The same, for when the form had another value until now, and that may show an error. */
  function settleAndCheck() {
    const before = select.current?.value;
    settle();
    if (select.current?.value !== before) checkAgain();
  }

  return {
    select,
    settle,
    attach(node: HTMLSelectElement | null) {
      if (!node || node === select.current) return;
      select.current = node;
      [first, other] = node.options;
      last = first;
    },
    draw(next: Drawn) {
      drawn = next;
      // React resets a form right after this, once its action is done. The selection cannot
      // follow a reset here, so then that waits for `settle`.
      if (!isReset()) write();
    },
    /** Hears of every reset from now on, until `stop`. It needs the tag to be on the page. */
    listen() {
      if (select.current) stopListening ??= watchReset(select.current, settle);
    },
    stop() {
      stopListening?.();
      stopListening = undefined;
    },
    /** An item can come and go without the control being drawn. The observer ends with the tag. */
    watchItems(onChange: () => void) {
      checkAgain = onChange;
      const group = select.current?.parentElement;
      if (observer || !group) return;
      observer = new MutationObserver(settleAndCheck);
      const attributeFilter = ["data-value"];
      observer.observe(group, { childList: true, subtree: true, attributeFilter });
    },
    /** Has the form hold `next` while `tell` runs, and until React has drawn what comes of it. */
    ask(next: string, tell: () => void) {
      asking = { held: drawn?.held };
      choose(next);
      // The product can answer and then send the form, and a reset in between has taken `next`
      // away. `validation.ts` has the answer drawn first, but not if the form checks nothing.
      const form = select.current?.form;
      const root = form?.getRootNode();
      const onSubmit = (event: Event) => {
        // In a shadow root React sees no event and is in no hurry with the answer. It draws that
        // together with something that is urgent.
        if (event.target === form) flushSync(checkAgain);
      };
      root?.addEventListener("submit", onSubmit, true);
      try {
        tell();
      } finally {
        // React draws in a microtask that is ahead of this one. If it has drawn nothing, the
        // product did not accept the value, or not yet. It can have sent the form with it, and
        // then what was wrong with that value must not stay with the one from before.
        queueMicrotask(() => {
          root?.removeEventListener("submit", onSubmit, true);
          asking = undefined;
          settleAndCheck();
        });
      }
    },
  };
}

interface RadiosProps extends Omit<OwnProps, "onValueChange" | "disabled" | "readOnly"> {
  chosen: RefObject<string | undefined>;
  entry: ReturnType<typeof createEntry>;
  held: Drawn["held"];
  initial: Drawn["initial"];
  state: { disabled: boolean; readOnly: boolean; required: boolean };
}

function Radios({
  chosen,
  entry,
  held,
  initial,
  state,
  variant = "segments",
  name,
  form,
  validate,
  errorMessages,
  className,
  children,
  ref,
  ...props
}: RadiosProps) {
  const selection = segmented.useBehavior((it) => it);
  const known = segmented.useBehavior((it) => it.value());
  // Hidden by an <Activity>, the selection hears of a new value only once it shows again.
  const value = held ?? known;
  const group = useRef<HTMLDivElement>(null);
  const input = entry.select;
  // The list keeps a `ref` that stays the same from running again every time this draws.
  useImperativeHandle(ref, () => group.current as HTMLDivElement, []);
  const [target] = useState(() => ({
    get current(): HTMLElement | null {
      return group.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]') ?? null;
    },
  }));
  // An effect of this kind is the only one that also runs while it is hidden.
  useInsertionEffect(() => entry.draw({ selection, held, initial }));
  // It is taken back only when the control is gone for good, so what began goes on until then.
  useInsertionEffect(() => () => entry.stop(), [entry]);
  useLayoutEffect(() => entry.listen(), [entry]);
  // Choosing can hide the control before it is drawn. The `Field` hears of it now: once it shows
  // again, that would take back an answer that came in between. `changed` is always the same
  // function, so the first `field` is enough.
  const field = useRef(use(FieldContext));
  useLayoutEffect(
    () => () => {
      const isPending = chosen.current !== undefined && chosen.current === input.current?.value;
      chosen.current = undefined;
      if (!isPending) return;
      field.current?.changed();
      // React passes on no event while it hides something.
      queueMicrotask(() => input.current?.dispatchEvent(new Event("input", { bubbles: true })));
    },
    [chosen, input],
  );
  const link = useFieldControl({
    component: "SegmentedControl",
    input,
    target,
    isGroup: true,
    // What is about to be sent. The product may not have drawn it yet. A <select> cannot be
    // read-only, so the browser would have that checked too.
    validate:
      validate && (() => (state.readOnly ? undefined : validate(input.current?.value ?? ""))),
    errorMessages,
    own: props,
  });

  const [, checkAgain] = useReducer((times: number) => times + 1, 0);
  useLayoutEffect(() => {
    entry.settle();
    entry.watchItems(checkAgain);
  });

  // A change of an <input> comes with an event. This one is changed by code, so it needs one
  // made by hand: it takes back what the server said, and has the fields that depend on this
  // one checked again. A reset is not a change that the user made.
  const last = useRef(value);
  useLayoutEffect(() => {
    if (last.current === value) return;
    last.current = value;
    const isByUser = chosen.current === value;
    chosen.current = undefined;
    if (isByUser) input.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [value, chosen, input]);

  // `Field` waits for the `focus` of the tag with the label, to not say an error that is read
  // there anyway. The group itself never has focus, and that of an item does not bubble.
  useEffect(() => {
    const node = group.current;
    const onFocusIn = ({ relatedTarget }: FocusEvent) => {
      if (!node?.contains(relatedTarget as Node | null)) node?.dispatchEvent(new Event("focus"));
    };
    node?.addEventListener("focusin", onFocusIn);
    return () => node?.removeEventListener("focusin", onFocusIn);
  }, []);

  return (
    <Group
      {...props}
      {...link}
      ref={group}
      className={join(variant === "chips" ? chip.wrapping : styles.segments, className)}
    >
      {children}
      {/* What the browser checks and sends. Not an <input>: with a second one of those for text,
          Enter in a text field does not send a form without a button. Without `autoComplete`
          the browser could bring back an old value that no item shows. */}
      <select
        ref={entry.attach}
        className={styles.input}
        name={name}
        form={form}
        // Without a `Field` the browser puts its bubble here, and focus. The first key goes on to
        // where focus can be seen. Going there at once would leave the bubble behind in Firefox.
        onKeyDown={(event) => {
          // Space and others would open the list.
          if (event.key !== "Tab" && !event.ctrlKey && !event.metaKey) event.preventDefault();
          target.current?.focus();
        }}
        disabled={state.disabled}
        // Nobody can fix a value that is read-only, and a <select> does not know that.
        required={state.required && !state.readOnly}
        autoComplete="off"
        tabIndex={-1}
        aria-hidden="true"
      >
        {/* The browser chooses the one at the top, also before any JavaScript runs. */}
        <option className={styles.option} value={held ?? initial} />
        <option className={styles.option} value="" />
      </select>
    </Group>
  );
}

export interface SegmentedControlItemProps extends PropsOf<typeof Item> {
  /** What `value` of `<SegmentedControl>` calls this item. No two may have the same. */
  value: string;
  /**
   * Takes the item out of use. The arrow keys skip it.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * One `<svg>` before the text: an icon of Lucide, such as `<Bus />`, or one of the product.
   * Screen readers skip it. A check mark takes its place while the item is chosen.
   */
  startIcon?: ReactNode;
  /** What the item says. */
  children: ReactNode;
  /** Receives the `<button>`. */
  ref?: Ref<HTMLButtonElement> | undefined;
}

/** One of the items to choose from. */
export function SegmentedControlItem({
  value,
  disabled = false,
  startIcon,
  className,
  children,
  ...props
}: SegmentedControlItemProps) {
  return (
    <Item
      {...props}
      {...(startIcon != null && { "data-icon": "" })}
      options={{ value, disabled }}
      // The form looks here for which items there are.
      data-value={value}
      className={join(chip.root, className)}
    >
      <ChipContent startIcon={startIcon}>{children}</ChipContent>
    </Item>
  );
}
