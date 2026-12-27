import { Field, Switch } from "@tidebase-ui/react";

export default function States() {
  return (
    <>
      <Field label="읽기 전용">
        <Switch readOnly defaultChecked />
      </Field>
      <Field label="비활성">
        <Switch disabled defaultChecked />
      </Field>
    </>
  );
}
