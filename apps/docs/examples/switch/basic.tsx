import { Field, Switch } from "@tidebase-ui/react";

export default function Basic() {
  return (
    <Field label="지출 알림" description="쓸 때마다 알려 드려요.">
      <Switch name="alerts" defaultChecked />
    </Field>
  );
}
