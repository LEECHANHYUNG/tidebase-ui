/**
 * What the types of the field for amounts have to stop. `pnpm typecheck` runs this file: an
 * unused @ts-expect-error is itself an error.
 */

import { AmountField, Field } from "@tidebase-ui/react";
import { useState } from "react";

export const html = (
  <AmountField name="amount" required readOnly placeholder="0" enterKeyHint="done" form="far" />
);

/** What a server gives back is often `null`, or missing. */
export const answered = (answer: { amount?: number | null }) => (
  <AmountField defaultValue={answer.amount} />
);

export function Held() {
  const [amount, setAmount] = useState<number | null>(null);
  return (
    <Field label="Amount">
      <AmountField
        value={amount}
        onValueChange={setAmount}
        onChange={(event) => event.currentTarget.value.trim()}
        validate={(value) => (value !== null && value % 10 !== 0 ? "No single won." : undefined)}
        errorMessages={{ rangeUnderflow: "Too little." }}
        min={1000}
        max={50000}
      />
    </Field>
  );
}

// @ts-expect-error An amount is a number. A text could have commas.
export const text = <AmountField value="12,000" />;

// @ts-expect-error The same at the start.
export const textAtStart = <AmountField defaultValue="12000" />;

// @ts-expect-error An empty field has no amount, so the product has to expect `null`.
export const neverEmpty = <AmountField onValueChange={(value) => value.toFixed()} />;

// @ts-expect-error A promise would always count as an error.
export const later = <AmountField validate={async () => undefined} />;

// @ts-expect-error A limit is a number too.
export const textLimit = <AmountField min="1000" />;

// @ts-expect-error It is always a field for text.
export const typed = <AmountField type="number" />;

// @ts-expect-error There are no buttons and no keys that go up and down.
export const stepped = <AmountField step={100} />;

// @ts-expect-error It would see the commas.
export const patterned = <AmountField pattern="[0-9]+" />;
