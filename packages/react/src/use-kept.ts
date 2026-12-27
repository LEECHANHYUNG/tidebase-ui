import { useState } from "react";

/** Keeps what the user did on the page while a form is checked and sent. */
export interface Keeper {
  /** Call it right before React draws. Returns whether there is anything to keep. */
  keep(): boolean;
  /**
   * From here on the page shows the value of the product again. Also call it when the user makes
   * another change: what was kept is an old value by then.
   */
  letGo(): void;
}

/**
 * The value to draw for a control whose value the product holds.
 *
 * The user has changed it, and the product hears of that. In the same function it can send the
 * form before it gives the new value back. Drawing at that moment would put the old value on
 * the page, and the form would send that one. So for as long as the product still has the value
 * from before, this returns what the user did. As that is on the page already, React changes
 * nothing there: not the cursor, not a character that is still being put together, not what the
 * user can undo. Any other value of the product is its answer, and counts.
 */
export function useKept<Value>(
  /** What the product says. `undefined` if the control holds the value itself. */
  value: Value | undefined,
  /** Reads what is on the page. */
  read: () => Value,
  isSame: (one: Value, other: Value) => boolean = Object.is,
): [Value | undefined, Keeper] {
  const [kept, setKept] = useState<{ now: Value; before: Value }>();
  const isKept = kept && value !== undefined && isSame(value, kept.before);
  // The product has answered. Should it go back to the value from before, it means that one.
  if (kept && !isKept) setKept(undefined);
  return [
    isKept ? kept.now : value,
    {
      keep() {
        if (value === undefined) return false;
        const now = read();
        // The product has drawn this value, and React shows no other one once an event is over.
        // Something can be left from the last time, if the user has gone back since then.
        const isOwn = isSame(now, value);
        setKept(isOwn ? undefined : { now, before: value });
        return !isOwn;
      },
      letGo: () => setKept(undefined),
    },
  ];
}
