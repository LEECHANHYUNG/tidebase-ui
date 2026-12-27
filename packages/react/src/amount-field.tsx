"use client";

import {
  type InputHTMLAttributes,
  type Ref,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useReducer,
  useRef,
  useSyncExternalStore,
} from "react";
import { isShowable, toAmount, toText } from "./amount.ts";
import * as styles from "./amount-field.css.ts";
import { AmountInput } from "./amount-input.ts";
import { decimalsOf, markersOf, symbolOf } from "./currency.ts";
import { join } from "./join.ts";
import { useMessages } from "./messages.tsx";
import { useKept } from "./use-kept.ts";
import { useTextControl } from "./use-text-control.ts";
import type { ErrorMessages } from "./validation.ts";

/** What makes no sense for an amount, or would see its commas. */
type LeftOut =
  | "type"
  | "value"
  | "defaultValue"
  | "min"
  | "max"
  | "step"
  | "minLength"
  | "maxLength"
  | "pattern";

export interface AmountFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, LeftOut> {
  /**
   * The currency, by its code of ISO 4217. It decides how many decimals there are and what
   * shows after the amount.
   * @default "KRW"
   */
  currency?: string | undefined;
  /**
   * What shows after the amount instead of the symbol, and what screen readers say. Keep it
   * to four letters. For the won it is the word that `<MessagesProvider>` has for it.
   */
  currencyLabel?: string | undefined;
  /** The amount, when the product holds it. `null` is an empty field, and not the same as 0. */
  value?: number | null | undefined;
  /** The amount at the start and after a reset, when the field holds it. */
  defaultValue?: number | null | undefined;
  /**
   * Runs when the amount becomes another one, with `null` for an empty field. With a `value`,
   * it also hears of what the user typed before React was there.
   */
  onValueChange?: ((value: number | null) => void) | undefined;
  /**
   * The least amount. It is checked when the form is sent, and never changes what the user
   * typed. It needs a `Field` around it, for the message.
   */
  min?: number | undefined;
  /** The largest amount. It works like `min`. */
  max?: number | undefined;
  /**
   * Checks the amount once nothing else is wrong with it. Return what is wrong, or nothing. It
   * needs a `Field` around it. The server has to check as well.
   */
  validate?: ((value: number | null) => string | undefined) | undefined;
  /**
   * Replaces the messages of the browser, which are in the language of the browser. An amount
   * can have `valueMissing`, `rangeUnderflow` and `rangeOverflow`. It needs a `Field` around it.
   */
  errorMessages?: ErrorMessages | undefined;
  /** What the form calls the amount. It sends plain digits, such as `12000` or `12.5`. */
  name?: string | undefined;
  /** Receives the `<input>` that the user types in. Its `value` is the text with commas. */
  ref?: Ref<HTMLInputElement> | undefined;
}

/**
 * Takes an amount of money and writes commas while the user types. `className`, `style` and
 * `hidden` go to the box around it, and every other prop to the `<input>`.
 */
export function AmountField({
  currency: givenCurrency = "KRW",
  currencyLabel,
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  validate,
  errorMessages,
  name,
  ref,
  className,
  style,
  hidden,
  onChange,
  "aria-describedby": describedBy,
  ...props
}: AmountFieldProps) {
  const messages = useMessages();
  const unitId = useId();
  const currency = givenCurrency.toUpperCase();
  const decimals = decimalsOf(currency);
  const symbol = currency === "KRW" ? messages.won : symbolOf(currency);
  const unit = currencyLabel ?? symbol;
  const isHeld = value !== undefined;

  const node = useRef<HTMLInputElement>(null);
  const sent = useRef<HTMLInputElement>(null);
  const editor = useRef<AmountInput>(undefined);
  const [shown, keeper] = useKept(value, () => editor.current?.amount ?? null);
  const text = toText(isHeld ? shown : defaultValue, decimals);
  /** The amount that the product knows of, or that it was told last. */
  const known = useRef<number | null>(null);
  const [, redraw] = useReducer((count: number) => count + 1, 0);

  const tell = () => {
    const amount = editor.current?.amount ?? null;
    // If the product does not take the amount, nothing else would draw the old one again.
    if (isHeld) redraw();
    if (amount === known.current) return;
    known.current = amount;
    onValueChange?.(amount);
  };
  const isChecked = validate || min !== undefined || max !== undefined;
  const input = useTextControl<HTMLInputElement, typeof props & { defaultValue: string }>(
    "AmountField",
    {
      ...props,
      defaultValue: text,
      "aria-describedby": join(unitId, describedBy),
      ref: node,
      errorMessages,
      validate: isChecked
        ? () => {
            const amount = editor.current?.amount ?? null;
            const problem = amount !== null && findProblem(amount, min, max);
            if (problem) return errorMessages?.[problem.name] || problem.message();
            return validate?.(amount);
          }
        : undefined,
      onChange: (event) => {
        onChange?.(event);
        tell();
      },
    },
    keeper,
  );
  useImperativeHandle(ref, () => node.current as HTMLInputElement, []);

  const rules = {
    decimals,
    markers: () => markersOf(currency, unit),
    onAmount: () => write(sent.current, editor.current?.amount),
    onSettled: redraw,
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect below passes on the rest.
  useLayoutEffect(() => {
    const tag = node.current as HTMLInputElement;
    const own = new AmountInput(tag, rules);
    editor.current = own;
    known.current = own.amount;
    const stop = own.start();
    if (isHeld) tell();
    const { ownerDocument } = tag;
    const onReset = (event: Event) => {
      if (event.target !== tag.form) return;
      // It arrives before the browser changes the text, and someone may read the form at once.
      write(sent.current, toAmount(tag.defaultValue));
      setTimeout(() => {
        own.reset();
        known.current = own.amount;
        write(sent.current, own.amount);
      });
    };
    ownerDocument.addEventListener("reset", onReset, true);
    return () => {
      stop();
      ownerDocument.removeEventListener("reset", onReset, true);
    };
  }, []);
  useLayoutEffect(() => {
    const own = editor.current as AmountInput;
    const isOther = own.update(rules, shown);
    write(sent.current, own.amount);
    if (isOther && !isHeld) tell();
    else known.current = own.amount;
  });

  const given = isHeld ? value : defaultValue;
  const isWrong = given != null && !isShowable(given, decimals);
  useLayoutEffect(() => {
    if (process.env.NODE_ENV === "production" || !isWrong) return;
    console.error(
      `<AmountField>: it cannot show ${given}. An amount is 0 or more, and small enough for a number to be exact. The field is empty instead.`,
    );
  }, [isWrong, given]);

  // Until React is there, nobody passes on what the user types, and the form would send the old
  // amount. So the browser must not send it when the text is another one.
  const isReady = useSyncExternalStore(subscribe, isInBrowser, isOnServer);
  const guard = !isReady &&
    name !== undefined && {
      required: props.required || text !== "",
      pattern: text === "" ? "(?!)" : text.replaceAll(".", "\\."),
    };

  return (
    <span className={join(styles.root, className)} style={style} hidden={hidden}>
      <input
        inputMode={decimals === 0 ? "numeric" : "decimal"}
        {...input}
        {...guard}
        type="text"
        className={join(styles.input, styles.room[roomFor(unit)])}
      />
      <span className={styles.unit} aria-hidden="true">
        {unit}
      </span>
      {/* A `$` could be any dollar, so without words of the product it is the code. */}
      <span id={unitId} hidden>
        {currencyLabel ?? (currency === "KRW" ? symbol : currency)}
      </span>
      {name !== undefined && (
        <input
          ref={sent}
          type="hidden"
          name={name}
          form={props.form}
          disabled={props.disabled}
          defaultValue={toSent(toAmount(text))}
        />
      )}
    </span>
  );
}

const subscribe = () => () => {};
const isInBrowser = () => true;
const isOnServer = () => false;

const toSent = (amount: number | null | undefined) => (amount == null ? "" : String(amount));

function write(tag: HTMLInputElement | null, amount: number | null | undefined): void {
  if (tag) tag.value = toSent(amount);
}

function roomFor(unit: string): 1 | 2 | 3 | 4 {
  // Letters of Korean, Chinese and Japanese are as wide as they are high.
  const width = [...unit].reduce((sum, it) => sum + (it > "\u2e80" ? 1 : 0.72), 0);
  return Math.min(4, Math.max(1, Math.ceil(width))) as 1 | 2 | 3 | 4;
}

function findProblem(amount: number, min: number | undefined, max: number | undefined) {
  if (min !== undefined && amount < min) {
    return { name: "rangeUnderflow", message: () => askBrowser("min", min, amount) } as const;
  }
  if (max !== undefined && amount > max) {
    return { name: "rangeOverflow", message: () => askBrowser("max", max, amount) } as const;
  }
  return undefined;
}

/** The browser only checks a range in a field for numbers. This borrows its words. */
function askBrowser(rule: "min" | "max", limit: number, amount: number): string {
  const probe = document.createElement("input");
  probe.type = "number";
  probe.step = "any";
  probe[rule] = String(limit);
  probe.value = String(amount);
  return probe.validationMessage;
}
