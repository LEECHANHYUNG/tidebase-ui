"use client";

import { type HTMLAttributes, type Ref, useEffect, useRef } from "react";
import { join } from "./join.ts";
import { useMessages } from "./messages.tsx";
import * as styles from "./progress-bar.css.ts";

interface ProgressBarOwnProps
  extends Omit<
    HTMLAttributes<HTMLDivElement>,
    | "aria-valuemax"
    | "aria-valuemin"
    | "aria-valuenow"
    | "aria-valuetext"
    | "children"
    | "defaultValue"
    | "role"
  > {
  /**
   * What the bar is about. It shows above the bar, next to the value. Leave it out only where
   * the screen already says both. The bar is then alone, and `aria-labelledby` or `aria-label`
   * names it.
   */
  label?: string | undefined;
  /**
   * The `value` of an empty bar.
   * @default 0
   */
  min?: number | undefined;
  /**
   * The `value` of a full bar. A larger value fills the bar too, and the text tells how much it is.
   * @default 100
   */
  max?: number | undefined;
  /**
   * What the value says, on the screen and for screen readers, such as `1,184,300 of 1,500,000`.
   * Without it, it is the share in percent.
   */
  valueText?: string | undefined;
  /** Use `valueText`. TypeScript lets any prop with a `-` pass in JSX, unless it is listed. */
  "aria-valuetext"?: never;
  /** Use `value`. */
  "aria-valuenow"?: never;
  /** Use `min`. */
  "aria-valuemin"?: never;
  /** Use `max`. */
  "aria-valuemax"?: never;
  /** Receives the `<div>` around everything. */
  ref?: Ref<HTMLDivElement> | undefined;
}

type ProgressBarValueProps =
  | {
      /**
       * `progress` for something that is being done and will be over, such as an upload.
       * `meter` for an amount that goes up and down, such as how much of a budget is spent.
       * Screen readers call them by different names.
       */
      kind: "progress" | "meter";
      /** Where it stands, from `min` to `max`. */
      value: number;
      indeterminate?: false | undefined;
    }
  | {
      kind: "progress";
      value: number;
      /**
       * It is not known how much is left. Only for `progress`: an amount is always known.
       * @default false
       */
      indeterminate: boolean;
    }
  | { kind: "progress"; value?: number | undefined; indeterminate: true };

export type ProgressBarProps = ProgressBarOwnProps & ProgressBarValueProps;

/** How far something is, or how much of something is used. */
export function ProgressBar({
  kind,
  label,
  value,
  min = 0,
  max = 100,
  valueText,
  indeterminate = false,
  className,
  ...props
}: ProgressBarProps) {
  const messages = useMessages();
  const track = useRef<HTMLSpanElement>(null);
  const isEndless = indeterminate && kind !== "meter";
  const share = isEndless ? undefined : toShare(value, min, max);

  const percent = share === undefined ? 0 : toPercent(share);
  let ownText = writePercent(percent);
  if (percent === Number.POSITIVE_INFINITY) ownText = messages.over100;
  if (share === undefined) ownText = isEndless ? messages.pending : messages.unknown;
  const text = valueText || ownText;
  const filled = Math.min(Math.max(share ?? 0, 0), 1) * 100;

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (kind !== "progress" && kind !== "meter") {
      console.error(`<ProgressBar>: \`kind\` is ${kind}. It has to be "progress" or "meter".`);
    }
    if (indeterminate && kind === "meter") {
      console.error(
        '<ProgressBar>: a "meter" cannot be `indeterminate`. Draw a `<Skeleton>` until the amount is known.',
      );
    }
    if (!isEndless && share === undefined) {
      const given = Object.entries({ value, min, max })
        .map(([name, it]) => `\`${name}\` is ${typeof it === "string" ? `"${it}"` : String(it)}`)
        .join(", ");
      console.error(
        `<ProgressBar>: ${given}. All have to be numbers, and \`min\` cannot be above \`max\`, so the bar is empty.`,
      );
    }
  }, [kind, indeterminate, isEndless, share, value, min, max]);

  const { "aria-label": otherName, "aria-labelledby": nameId } = props;
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || label?.trim() || otherName?.trim()) return;
    // The name may come from another place, which is on the page by now.
    const ids = nameId?.split(/\s+/) ?? [];
    const root = track.current?.getRootNode() as Document | ShadowRoot | undefined;
    if (ids.some((id) => hasName(root?.getElementById(id)))) return;
    console.error(
      "<ProgressBar>: it has no name for screen readers. Give it a `label`, or an `aria-labelledby` with the `id` of the text that names it.",
    );
  }, [label, otherName, nameId]);

  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: both roles below support them.
    <div
      {...props}
      role={kind === "meter" ? "meter" : "progressbar"}
      aria-label={label || otherName}
      // In percent, because not every screen reader says `aria-valuetext`. It also keeps the
      // range valid where `min` and `max` are the same, and the value inside of it.
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={isEndless ? undefined : Math.min(Math.max(percent, 0), 100)}
      aria-valuetext={text}
      data-indeterminate={isEndless ? "" : undefined}
      className={join(styles.root, className)}
    >
      {label ? (
        // The bar has both as its name and value, so as a text they would be read twice.
        <span className={styles.header} aria-hidden="true">
          <span className={styles.label}>{label}</span>
          <span className={styles.value}>{text}</span>
        </span>
      ) : null}
      <span ref={track} className={styles.track}>
        {/* A width that is an attribute, because a strict policy forbids the `style` of a server. */}
        <svg
          className={join(styles.drawing, isEndless && styles.sliding)}
          aria-hidden="true"
          focusable="false"
        >
          {isEndless && <rect className={join(styles.bar, styles.part)} />}
          {filled > 0 && (
            <>
              <rect className={join(styles.bar, styles.dot)} />
              <rect className={styles.bar} width={`${filled}%`} />
            </>
          )}
        </svg>
      </span>
    </div>
  );
}

/** Whether it has a text, or a picture that says something, such as an `<Icon label>`. */
const hasName = (element: Element | null | undefined) =>
  !!element?.textContent?.trim() || !!element?.matches(`:is(${NAMED}), :has(${NAMED})`);
const NAMED = '[aria-label]:not([aria-label=""]), img[alt]:not([alt=""])';

/**
 * Where `value` is between `min` (0) and `max` (1), and past them. `Infinity` is something out of
 * nothing, such as money spent from a budget of 0. Nothing out of nothing is 0. `undefined` when
 * there is no telling. Data without types can bring anything, and `null` would count as 0.
 */
function toShare(value: unknown, min: unknown, max: unknown): number | undefined {
  if (typeof value !== "number" || typeof min !== "number" || typeof max !== "number") {
    return undefined;
  }
  const range = max - min;
  if (!Number.isFinite(value) || !Number.isFinite(range) || range < 0) return undefined;
  if (range === 0) return value > max ? Number.POSITIVE_INFINITY : 0;
  return (value - min) / range;
}

/**
 * A whole number. It is 0 or 100 only if that is exactly so: 99.6% is not done yet, and 100.4%
 * of a budget is too much.
 */
function toPercent(share: number): number {
  // A sum such as 0.1 + 0.2 is a tiny bit off, and would be more than all of 0.3.
  const exact = Number((share * 100).toFixed(9));
  const percent = Math.round(exact);
  if (exact < 0) return Math.min(percent, -1);
  if (exact > 0 && exact < 100) return Math.min(Math.max(percent, 1), 99);
  if (exact > 100) return Math.max(percent, 101);
  return exact;
}

/** With the minus of mathematics, because some screen readers skip a hyphen. */
const writePercent = (percent: number) => `${percent < 0 ? "\u2212" : ""}${Math.abs(percent)}%`;
