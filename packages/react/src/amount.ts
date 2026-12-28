/** A text in the field, and where the caret is in it. */
export interface Edited {
  text: string;
  caret: number;
}

const withoutCommas = (text: string) => text.replaceAll(",", "");

/**
 * Up to here every amount comes back from a number as it went in. With decimals that is less
 * than the largest safe integer: a number only keeps any 15 digits.
 */
const limitOf = (decimals: number) => (decimals === 0 ? Number.MAX_SAFE_INTEGER : 1e15 - 1);

const isTooLarge = (whole: string, fraction: string, decimals: number) =>
  Number(whole + fraction.padEnd(decimals, "0")) > limitOf(decimals);

const group = (whole: string) => whole.replace(/\B(?=(\d{3})+$)/g, ",");

/** The amount that a text of the field stands for. Only an empty field has none. */
export const toAmount = (text: string): number | null =>
  text === "" ? null : Number(withoutCommas(text)) || 0;

/**
 * Can the field show it? With decimals, `Infinity` would become the text `Infinity00`. That is
 * no number, and so never too large.
 */
export const isShowable = (amount: number, decimals: number) =>
  Number.isFinite(amount) &&
  amount >= 0 &&
  !isTooLarge(...split(amount.toFixed(decimals)), decimals);

/** How an amount looks while nobody is typing: `12,000`, `12.50`. */
export function toText(amount: number | null | undefined, decimals: number): string {
  if (amount == null || !isShowable(amount, decimals)) return "";
  const [whole, fraction] = split(amount.toFixed(decimals));
  return group(whole) + (Number(fraction) === 0 ? "" : `.${fraction}`);
}

function split(plain: string): [whole: string, fraction: string] {
  const [whole = "", fraction = ""] = plain.split(".");
  return [whole, fraction];
}

/** Could `edit` have made this text? */
export function isText(text: string, decimals: number): boolean {
  const [whole, fraction] = split(text);
  const plain = withoutCommas(whole);
  return (
    /^\d*(\.\d*)?$/.test(plain + text.slice(whole.length)) &&
    group(plain) === whole &&
    (decimals > 0 || !text.includes(".")) &&
    fraction.length <= decimals &&
    !isTooLarge(plain, fraction, decimals)
  );
}

/**
 * Reads what the user typed or brought from elsewhere: `12,000원`, `₩12,000`. Returns the
 * digits, or nothing when it could also mean another amount: `1.234,56`, `1만 2천원`, `-5,000`,
 * `$12` in a field for won. Taking the digits out of those would quietly change the amount.
 */
export function read(given: string, decimals: number, markers: string[]): string | undefined {
  // Keyboards for Chinese and Japanese type digits that are as wide as a letter.
  let rest = given
    .replace(/[\uff01-\uff5e]/g, (it) => String.fromCharCode(it.charCodeAt(0) - 0xfee0))
    .replaceAll("\uffe6", "₩")
    .replaceAll("\uffe5", "¥")
    .trim();
  const before = markers.find((it) => rest.startsWith(it));
  if (before) rest = rest.slice(before.length).trim();
  const after = markers.find((it) => rest.endsWith(it));
  if (after) rest = rest.slice(0, -after.length).trim();

  // Nobody groups digits after a zero. In `0,500` the comma is a decimal one, for half of it.
  const match = /^(\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.(\d*))?$/.exec(rest);
  if (!match || rest === "") return undefined;
  const whole = withoutCommas(match[1] as string);
  const fraction = match[2];
  if (fraction === undefined) return whole;
  // A spreadsheet writes `12,000.00` for won too. Three zeros could be `12.000` for 12,000.
  if (decimals === 0) return whole && /^00?$/.test(fraction) ? whole : undefined;
  return fraction.length <= decimals ? `${whole}.${fraction}` : undefined;
}

/**
 * Puts `insert`, which `read` returned, in the place of a part of the text. Returns nothing
 * when the field cannot take it, like a key after `maxLength`.
 */
export function edit(
  text: string,
  start: number,
  end: number,
  insert: string,
  decimals: number,
): Edited | undefined {
  let left = withoutCommas(text.slice(0, start)) + insert;
  const right = withoutCommas(text.slice(end));
  if ((left + right).split(".").length > 2) return undefined;

  // Zeros at the start go away as soon as the caret is past them. Those after the caret stay:
  // whoever deletes the 1 of 1,000 is about to type another digit there, and wants 5,000.
  left = left.replace(/^0+(?=\d)/, "");
  if (left === "0" && /^\d/.test(right)) left = "";
  if (left.startsWith(".")) left = `0${left}`;

  const plain = left + right;
  const [whole, fraction] = split(plain);
  if (fraction.length > decimals || isTooLarge(whole, fraction, decimals)) return undefined;
  const next = group(whole) + plain.slice(whole.length);
  return { text: next, caret: placeAfter(next, left.length) };
}

/** Where the caret is when that many characters are before it, not counting commas. */
function placeAfter(text: string, count: number): number {
  let place = 0;
  for (let left = count; left > 0; place++) if (text[place] !== ",") left--;
  return place;
}
