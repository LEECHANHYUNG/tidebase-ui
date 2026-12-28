/**
 * Mistakes with a toast that must be a type error.
 * `pnpm typecheck` runs this file: an unused @ts-expect-error is itself an error.
 */

import {
  closeToast,
  showToast,
  Toast,
  type ToastAction,
  type ToastCloseReason,
  type ToastOptions,
  type ToastProps,
} from "@tidebase-ui/react/experimental";

const undo: ToastAction = { label: "Undo", onSelect() {} };

export function right(description: string | undefined, action: ToastAction | undefined) {
  showToast({ title: "Saved" });
  // As a product that only sometimes has them passes them on.
  showToast({ title: "Saved", description, action, onClose: undefined });
  showToast({
    title: "Deleted",
    action: { label: "Undo", onSelect: () => showToast({ title: "It is back" }) },
    onClose: ({ reason }) => log(reason),
  });
  closeToast();
}
const log = (_reason: ToastCloseReason) => {};
export const wrapped = (title: string): ToastOptions => ({ title, action: undo });
export const ownWords = (props: ToastProps) => <Toast label="News" closeLabel="Close" {...props} />;

export function wrong() {
  // @ts-expect-error The title is missing.
  showToast({ description: "More" });
  // @ts-expect-error Screen readers are told the words, so they have to be text.
  showToast({ title: <b>Saved</b> });
  // @ts-expect-error The same.
  showToast({ title: "Saved", description: <a href="/list">List</a> });
  // @ts-expect-error A button that does nothing.
  showToast({ title: "Deleted", action: { label: "Undo" } });
  // @ts-expect-error A button that says nothing.
  showToast({ title: "Deleted", action: { onSelect() {} } });
  // @ts-expect-error There is one button.
  showToast({ title: "Deleted", action: [undo, undo] });
  // @ts-expect-error It is not for errors, so there is only one look.
  showToast({ title: "Failed", tone: "danger" });
}

// @ts-expect-error `label` names it.
export const named = <Toast aria-label="News" />;

// @ts-expect-error What it shows comes from `showToast()`.
export const filled = <Toast>Saved</Toast>;
