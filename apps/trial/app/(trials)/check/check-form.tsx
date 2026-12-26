"use client";

import { Button, Checkbox, CheckboxGroup, Field, Switch } from "@tidebase-ui/react";
import { useActionState, useState } from "react";
import { save } from "./save";

const week = Object.entries({ fri: "금요일", sat: "토요일", sun: "일요일" });

/** A form that a server action saves. */
export function CheckForm() {
  const [answer, action, pending] = useActionState(save, {
    count: 0,
    got: "없음",
    agree: false,
    alerts: true,
    days: [],
  });
  return (
    <>
      <form action={action} className="form">
        <Field label="약관에 동의" description="나중에 바꿀 수 있어요.">
          <Checkbox
            name="agree"
            required
            defaultChecked={answer.agree}
            errorMessages={{ valueMissing: "동의해야 저장할 수 있어요." }}
          />
        </Field>
        <Field label="지출 알림">
          <Switch name="alerts" defaultChecked={answer.alerts} />
        </Field>
        <Field label="읽기 전용">
          <Checkbox name="locked" readOnly defaultChecked />
        </Field>
        <Field label="쉬는 날" error={answer.error}>
          <CheckboxGroup
            name="days"
            required
            defaultValue={answer.days}
            errorMessages={{ valueMissing: "하나 이상 골라 주세요." }}
          >
            {week.map(([value, label]) => (
              <Field key={value} label={label}>
                <Checkbox value={value} />
              </Field>
            ))}
          </CheckboxGroup>
        </Field>
        <div className="row">
          <Button type="submit" pending={pending}>
            저장
          </Button>
          <Button type="reset" variant="subtle">
            처음으로
          </Button>
        </div>
      </form>
      {/* A reset of the form would also reset an <output> inside of it. */}
      <output aria-label="받은 답">{answer.count}번</output>
      <output aria-label="보낸 값">{answer.got}</output>
    </>
  );
}

const shops = ["모퉁이 식당", "역 앞 빵집"];

/** The product holds the values, and works out the one for all of them. */
export function Held() {
  const [value, setValue] = useState<string[]>(["모퉁이 식당"]);
  const [isOn, setOn] = useState(false);
  const isAll = value.length === shops.length;
  return (
    <>
      <Field label="지울 내역">
        <CheckboxGroup value={value} onValueChange={setValue}>
          <Field label="모두">
            <Checkbox
              checked={isAll}
              indeterminate={value.length > 0 && !isAll}
              onCheckedChange={(checked) => setValue(checked ? shops : [])}
            />
          </Field>
          {shops.map((shop) => (
            <Field key={shop} label={shop}>
              <Checkbox value={shop} />
            </Field>
          ))}
        </CheckboxGroup>
      </Field>
      <Field label="예산 정하기">
        <Switch checked={isOn} onCheckedChange={setOn} />
      </Field>
      <output aria-label="제품이 아는 값">{`${value.join("+")} / ${isOn}`}</output>
    </>
  );
}
