"use client";

import { AmountField, Field } from "@tidebase-ui/react";
import { useState } from "react";

export default function Value() {
  const [amount, setAmount] = useState<number | null>(30000);
  return (
    <Field
      label="함께 쓴 돈"
      description={amount === null ? "얼마를 썼나요?" : `둘이 나누면 ${amount / 2}원`}
    >
      <AmountField value={amount} onValueChange={setAmount} />
    </Field>
  );
}
