"use client";

import { AmountField, Button, Field } from "@tidebase-ui/react";
import { useActionState, useState } from "react";
import { save } from "./save";

/** A form that a server action saves. */
export function AmountForm() {
  const [answer, action, pending] = useActionState(save, {
    count: 0,
    got: "없음",
    amount: null,
    trip: 12.5,
  });
  return (
    <form action={action} className="form">
      <Field label="금액" description="영수증에 적힌 금액" error={answer.error}>
        <AmountField
          name="amount"
          required
          min={100}
          defaultValue={answer.amount}
          errorMessages={{
            valueMissing: "금액을 적어 주세요.",
            rangeUnderflow: "100원부터 적을 수 있어요.",
          }}
        />
      </Field>
      <Field label="여행에서 쓴 돈">
        <AmountField name="trip" currency="USD" defaultValue={answer.trip} />
      </Field>
      <div className="row">
        <Button type="submit" pending={pending}>
          저장
        </Button>
        <Button type="reset" variant="subtle">
          처음으로
        </Button>
      </div>
      {/* One piece of text: a reset of the form replaces it, and React finds only one again. */}
      <output aria-label="받은 답">{`${answer.count}번`}</output>
      <output aria-label="보낸 값">{answer.got}</output>
    </form>
  );
}

/** The product holds the amount and shows it next to the field. */
export function Half() {
  const [amount, setAmount] = useState<number | null>(30000);
  return (
    <>
      <AmountField aria-label="함께 쓴 돈" value={amount} onValueChange={setAmount} />
      <output aria-label="제품이 아는 값">{String(amount)}</output>
    </>
  );
}
