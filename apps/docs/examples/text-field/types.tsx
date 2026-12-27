import { Field, TextField } from "@tidebase-ui/react";

export default function Types() {
  return (
    <>
      <Field label="이메일">
        <TextField type="email" name="email" autoComplete="email" />
      </Field>
      <Field label="전화번호">
        <TextField type="tel" name="tel" autoComplete="tel" maxLength={13} />
      </Field>
    </>
  );
}
