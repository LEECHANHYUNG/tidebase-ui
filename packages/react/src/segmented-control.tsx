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
          chosen.current = next;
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
 * An `<Activity>` can hide the control. The form still sends the value, but React runs no
 * effect then, nothing hears of the selection, and refs are empty. So this keeps the tag, and
 * what it listens to does not end with an effect.
 */
function createEntry() {
  const select: RefObject<HTMLSelectElement | null> = { current: null };
  let drawn: Drawn | undefined;
  let isAsking = false;
  let observer: MutationObserver | undefined;
  let checkAgain = () => {};
  let stopListening: (() => void) | undefined;

  function put(value: string, isChosen: boolean) {
    const option = select.current?.options[0];
    if (!select.current || !option) return;
    option.value = value;
    // With -1 there is no value: nothing is sent, and `required` stops the form.
    select.current.selectedIndex = isChosen ? 0 : -1;
  }

  /** Goes back to what shows. */
  function settle() {
    if (isAsking || !drawn) return;
    const known = drawn.selection.value();
    const value = drawn.held ?? known;
    const items = [...(select.current?.parentElement?.querySelectorAll('[role="radio"]') ?? [])];
    const isChosen =
      // Without any item they may still be on their way.
      items.length === 0 ||
      // Hidden, the items do not know yet what the product has made of the value.
      value !== known ||
      items.some((it) => it.getAttribute("aria-checked") === "true");
    put(value, isChosen);
  }

  /** The same, for when the form had another value until now, and that may show an error. */
  function settleAndCheck() {
    const before = select.current?.value;
    settle();
    if (select.current?.value !== before) checkAgain();
  }

  function onReset() {
    if (!drawn) return;
    const { selection, initial } = drawn;
    const before = selection.value();
    if (initial !== undefined) selection.update({ value: initial });
    // Hidden, nobody draws the items again. Otherwise that settles it.
    if (selection.value() !== before) put(selection.value(), true);
    // The browser has chosen the only <option> again, also if no item shows it.
    else settle();
  }

  return {
    select,
    settle,
    attach(node: HTMLSelectElement | null) {
      if (node) select.current = node;
    },
    draw(next: Drawn) {
      drawn = next;
    },
    /** Hears of every reset from now on, until `stop`. It needs the tag to be on the page. */
    listen() {
      if (select.current) stopListening ??= watchReset(select.current, onReset);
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
      const attributeFilter = ["aria-checked"];
      observer.observe(group, { childList: true, subtree: true, attributeFilter });
    },
    /** Has the form hold `next` while `tell` runs, and until React has drawn what comes of it. */
    ask(next: string, tell: () => void) {
      isAsking = true;
      put(next, true);
      try {
        tell();
      } finally {
        // React draws in a microtask that is ahead of this one. If it has drawn nothing, the
        // product did not accept the value, or not yet. It can have sent the form with it, and
        // then what was wrong with that value must not stay with the one from before.
        queueMicrotask(() => {
          isAsking = false;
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
        {/* The `key` makes it a new one for a new value, and the browser chooses that by itself. */}
        <option key={value} className={styles.option} value={value} />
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
      className={join(chip.root, className)}
    >
      <ChipContent startIcon={startIcon}>{children}</ChipContent>
    </Item>
  );
}
