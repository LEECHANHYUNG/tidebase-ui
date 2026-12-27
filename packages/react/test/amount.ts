import { expect } from "vitest";
import { cdp, page, server, userEvent } from "vitest/browser";

/** What the tests of the field for amounts have in common. */
export const box = (name = "Amount") => page.getByRole("textbox", { name, exact: true });
export const tag = (name = "Amount") => box(name).element() as HTMLInputElement;

/** The text in the field, with `|` for the caret, or `[` and `]` around what is selected. */
export function look(name?: string): string {
  const { value, selectionStart, selectionEnd } = tag(name);
  const start = selectionStart as number;
  const end = selectionEnd as number;
  if (start === end) return `${value.slice(0, start)}|${value.slice(start)}`;
  return `${value.slice(0, start)}[${value.slice(start, end)}]${value.slice(end)}`;
}

/** Gives the field focus and puts the caret or the selection where `sign` says. */
export async function put(sign: string, name?: string): Promise<void> {
  await expect.element(box(name)).toHaveValue(sign.replace(/[|[\]]/g, ""));
  const start = sign.search(/[|[]/);
  const end = sign.includes("]") ? sign.indexOf("]") - 1 : start;
  tag(name).focus();
  tag(name).setSelectionRange(start, end);
  expect(look(name)).toBe(sign);
}

const mod = server.platform === "darwin" ? "Meta" : "Control";
export const UNDO = `{${mod}>}z{/${mod}}`;
export const REDO = `{${mod}>}{Shift>}z{/Shift}{/${mod}}`;

/** Copies `text` and pastes it into the field, with real keys. */
export async function paste(text: string, name?: string): Promise<void> {
  const { selectionStart, selectionEnd } = tag(name);
  const source = document.body.appendChild(document.createElement("textarea"));
  source.value = text;
  source.focus();
  source.select();
  await userEvent.copy();
  source.remove();
  tag(name).focus();
  tag(name).setSelectionRange(selectionStart, selectionEnd);
  await userEvent.paste();
}

/** Speaks to Chromium itself, which can do what a keyboard of a phone does. */
export const send = (method: string, params: object) =>
  (cdp() as unknown as { send(method: string, params: object): Promise<unknown> }).send(
    method,
    params,
  );
