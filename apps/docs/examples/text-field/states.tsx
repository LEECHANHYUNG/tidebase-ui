import { Field, TextField } from "@tidebase-ui/react";

export default function States() {
  return (
    <>
      <Field label="읽기 전용">
        <TextField readOnly defaultValue="모퉁이 식당" />
      </Field>
      <Field label="비활성">
        <TextField disabled defaultValue="모퉁이 식당" />
      </Field>
    </>
  );
}
