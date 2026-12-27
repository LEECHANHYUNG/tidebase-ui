import { AmountField, Field } from "@tidebase-ui/react";

export default function States() {
  return (
    <>
      <Field label="읽기 전용">
        <AmountField readOnly defaultValue={18500} />
      </Field>
      <Field label="비활성">
        <AmountField disabled defaultValue={18500} />
      </Field>
    </>
  );
}
