import { Field, Switch } from "@tidebase-ui/react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Card } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const states = [
  ["알림 Alerts", {}],
  ["읽기 전용 Read-only", { readOnly: true }],
  ["비활성 Disabled", { disabled: true }],
] as const;

picture(
  "states",
  <Card>
    {states.map(([label, state]) => (
      <div key={label}>
        <Field label={label}>
          <Switch {...state} />
        </Field>
        <Field label={label}>
          <Switch defaultChecked {...state} />
        </Field>
      </div>
    ))}
    {[false, true].map((on) => (
      <Field
        key={String(on)}
        label="알림 Alerts"
        requiredLabel="필수"
        description="쓸 때마다 알려 드려요."
        error="지금은 바꿀 수 없어요."
      >
        <Switch required defaultChecked={on} />
      </Field>
    ))}
  </Card>,
);

picture(
  "long text in a narrow place",
  <Card width={240}>
    <Field
      label="예산의 절반을 넘게 쓰면 바로 알려 주기"
      description="밤 열 시가 지나면 다음 날 아침에 알려 드려요."
    >
      <Switch defaultChecked />
    </Field>
  </Card>,
);

picture(
  "focus",
  <Card>
    <Field label="알림 Alerts">
      <Switch defaultChecked />
    </Field>
  </Card>,
  async () => {
    await userEvent.keyboard(TAB);
    expect(page.getByRole("switch").element().matches(":focus-visible")).toBe(true);
  },
);
