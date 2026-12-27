import { Field, TextField } from "@tidebase-ui/react";

export default function Basic() {
  return (
    <Field label="가게">
      <TextField name="shop" />
    </Field>
  );
}
