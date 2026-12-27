"use client";

import { AmountField, Button, Field } from "@tidebase-ui/react";
import { useState } from "react";

export default function Limits() {
  const [saved, setSaved] = useState("");
  return (
    <form
      style={{ display: "grid", gap: 20, width: "100%", maxWidth: 360 }}
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(String(new FormData(event.currentTarget).get("budget")));
      }}
    >
      <Field label="한 달 예산" description="10,000원부터 1,000,000원까지">
        <AmountField
          name="budget"
          required
          min={10000}
          max={1000000}
          errorMessages={{
            valueMissing: "예산을 적어 주세요.",
            rangeUnderflow: "10,000원부터 적을 수 있어요.",
            rangeOverflow: "1,000,000원까지 적을 수 있어요.",
          }}
          validate={(value) =>
            value !== null && value % 1000 !== 0 ? "1,000원 단위로 적어 주세요." : undefined
          }
        />
      </Field>
      <Button type="submit">저장</Button>
      <output>{saved && `보낸 값: ${saved}`}</output>
    </form>
  );
}
