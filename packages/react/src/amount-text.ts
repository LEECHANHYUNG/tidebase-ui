import { toText } from "./amount.ts";
import { decimalsOf } from "./currency.ts";

export type AmountSign = "minus" | "plus" | "none";

/** The signs of mathematics. A hyphen is shorter, and some screen readers skip it. */
const SIGNS = { minus: "\u2212", plus: "+", none: "" };

/**
 * An amount as it is written in a text: `−8,500원`, `+$12.50`. Empty when a number cannot hold
 * the amount exactly, and when it is no number at all: `null` would otherwise count as 0.
 */
export function writeAmount(
  amount: number,
  sign: AmountSign,
  currency: string,
  unit: string,
): string {
  if (typeof amount !== "number") return "";
  const digits = toText(Math.abs(amount), decimalsOf(currency));
  if (digits === "") return "";
  // Nothing went out or came in.
  const isZero = !/[1-9]/.test(digits);
  const mark = isZero ? "" : (SIGNS[amount < 0 ? "minus" : sign] ?? "");
  // `$12` and `12원`, but `12 CHF`.
  if (/\p{Sc}/u.test(unit)) return `${mark}${unit}${digits}`;
  return `${mark}${digits}${/^[a-z]/i.test(unit) ? "\u00a0" : ""}${unit}`;
}
