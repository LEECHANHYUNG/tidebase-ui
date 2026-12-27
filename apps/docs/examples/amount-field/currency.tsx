import { AmountField, Field } from "@tidebase-ui/react";

export default function Currency() {
  return (
    <>
      <Field label="저녁">
        <AmountField name="dinner" currency="USD" defaultValue={42.5} />
      </Field>
      <Field label="택시">
        <AmountField name="taxi" currency="JPY" currencyLabel="엔" defaultValue={3200} />
      </Field>
    </>
  );
}
