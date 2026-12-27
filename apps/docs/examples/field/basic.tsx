import { Field, TextField } from "@tidebase-ui/react";

export default function Basic() {
  return (
    <Field label="가게" description="영수증에 적힌 이름">
      <TextField name="shop" required />
    </Field>
  );
}
