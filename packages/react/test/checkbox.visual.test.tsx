import { Button, Checkbox, CheckboxGroup, Field } from "@tidebase-ui/react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { Card } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const states = [
  ["꺼짐 Off", {}],
  ["켜짐 On", { defaultChecked: true }],
  ["일부 Mixed", { indeterminate: true }],
] as const;

picture(
  "states",
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 20, padding: 4 }}>
    {[{}, { readOnly: true }, { disabled: true }].flatMap((more, row) =>
      states.map(([label, state]) => (
        <Field key={label + row} label={label}>
          <Checkbox {...state} {...more} />
        </Field>
      )),
    )}
    {states.map(([label, state]) => (
      <Field key={label} label={label} error="다시 골라 주세요.">
        <Checkbox {...state} />
      </Field>
    ))}
  </div>,
);

picture(
  "long text in a narrow place",
  <Card width={240}>
    <Field
      label="소비 내역을 바탕으로 만든 추천을 받는 데 동의해요"
      requiredLabel="필수"
      description="설정에서 언제든 바꿀 수 있어요."
      error="동의해야 다음으로 넘어갈 수 있어요."
    >
      <Checkbox required defaultChecked />
    </Field>
  </Card>,
);

picture(
  "group sent without a value",
  <form>
    <Card>
      <Field label="쉬는 날 Days" requiredLabel="필수" description="여러 개를 골라도 돼요.">
        <CheckboxGroup
          name="days"
          required
          // The words of the browser would change with its language and its version.
          errorMessages={{ valueMissing: "하나 이상 골라 주세요." }}
        >
          <Field label="월요일">
            <Checkbox value="mon" />
          </Field>
          <Field label="화요일">
            <Checkbox value="tue" />
          </Field>
        </CheckboxGroup>
      </Field>
      <Button type="submit">저장 Save</Button>
    </Card>
  </form>,
  async () => {
    const first = page.getByRole("checkbox", { name: "월요일" });
    (page.getByRole("button").element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(first).toHaveAccessibleDescription("하나 이상 골라 주세요.");
    await expect.element(first).toHaveFocus();
    expect(first.element().matches(":focus-visible")).toBe(true);
  },
);

picture(
  "focus",
  <Card>
    <Field label="동의 Agree">
      <Checkbox defaultChecked />
    </Field>
  </Card>,
  async () => {
    await userEvent.keyboard(TAB);
    expect(page.getByRole("checkbox").element().matches(":focus-visible")).toBe(true);
  },
);
