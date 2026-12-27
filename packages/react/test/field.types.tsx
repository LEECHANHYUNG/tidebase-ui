/**
 * What the types of the fields have to stop. `pnpm typecheck` runs this file: an unused
 * @ts-expect-error is itself an error.
 */

import { Field, Textarea, TextField } from "@tidebase-ui/react";
import type { FormEvent } from "react";

const control = <TextField name="shop" />;

export const labelled = <Field label="Shop">{control}</Field>;

// @ts-expect-error Without a label nobody knows what the field is for.
export const unlabelled = <Field>{control}</Field>;

// @ts-expect-error A label that may be missing is not enough.
export const maybeLabelled = (label?: string) => <Field label={label}>{control}</Field>;

// @ts-expect-error There is nothing to name.
export const empty = <Field label="Shop" />;

/** What a server gives back often has no entry for a field. */
export const answered = (errors: { shop?: string | undefined }) => (
  <Field label="Shop" error={errors.shop}>
    {control}
  </Field>
);

export const checked = (
  <TextField
    validate={(value) => (value.length > 3 ? undefined : "Too short.")}
    errorMessages={{ valueMissing: "Enter a shop." }}
    onChange={(event) => event.currentTarget.value.trim()}
    onValueChange={(value) => value.trim()}
  />
);

// @ts-expect-error A promise would always count as an error.
export const later = <TextField validate={async () => undefined} />;

// @ts-expect-error The browser has no such problem.
export const unknownProblem = <TextField errorMessages={{ missing: "Enter a shop." }} />;

// @ts-expect-error That is not a field for text.
export const box = <TextField type="checkbox" />;

export const html = (
  <TextField type="email" maxLength={5} minLength={2} pattern=".+@.+" size={3} inputMode="email" />
);

export const lines = <Textarea rows={5} maxLength={100} onValueChange={(it) => it.trim()} />;

// @ts-expect-error A field with several lines has no type.
export const typed = <Textarea type="email" />;

export const event = (
  <Textarea onChange={(it: FormEvent<HTMLTextAreaElement>) => it.currentTarget.rows} />
);
