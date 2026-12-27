import { Checkbox, Field } from "@tidebase-ui/react";

export default function States() {
  return (
    <>
      <Field label="읽기 전용">
        <Checkbox readOnly defaultChecked />
      </Field>
      <Field label="비활성">
        <Checkbox disabled defaultChecked />
      </Field>
    </>
  );
}
