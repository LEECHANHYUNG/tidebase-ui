import { Field, Textarea } from "@tidebase-ui/react";

export default function Basic() {
  return (
    <Field label="메모" description="나중에 찾을 때 쓸 말">
      <Textarea name="memo" maxLength={200} />
    </Field>
  );
}
