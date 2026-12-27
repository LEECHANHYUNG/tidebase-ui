import { AmountField, Field } from "@tidebase-ui/react";

export default function Basic() {
  return (
    <Field label="금액">
      <AmountField name="amount" defaultValue={18500} />
    </Field>
  );
}
