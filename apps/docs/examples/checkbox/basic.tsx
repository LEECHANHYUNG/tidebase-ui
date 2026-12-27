import { Checkbox, Field } from "@tidebase-ui/react";

export default function Basic() {
  return (
    <Field label="매달 되풀이하기" description="다음 달부터 같은 날에 저장돼요.">
      <Checkbox name="monthly" />
    </Field>
  );
}
