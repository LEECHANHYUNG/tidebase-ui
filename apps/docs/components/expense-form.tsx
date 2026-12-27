"use client";

import { AmountField, Button, Field, TextField } from "@tidebase-ui/react";
import { useState } from "react";

const noShop = "가게 이름을 적어 주세요.";

/** A small screen that works, for the introduction. */
export function ExpenseForm() {
  const [saved, setSaved] = useState("");
  return (
    <form
      style={{
        display: "grid",
        gap: 18,
        padding: "var(--tide-space-card)",
        borderRadius: "var(--tide-radius-card)",
        background: "var(--tide-color-bg-card)",
        boxShadow: "var(--tide-shadow-low)",
      }}
      // What was saved is not what the fields say from here on.
      onInput={() => setSaved("")}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const amount = Number(data.get("amount")).toLocaleString("ko");
        setSaved(`${String(data.get("shop")).trim()}에서 쓴 ${amount}원을 저장했어요.`);
      }}
    >
      <Field label="금액">
        <AmountField
          name="amount"
          required
          defaultValue={18500}
          errorMessages={{ valueMissing: "금액을 적어 주세요." }}
        />
      </Field>
      <Field label="가게" description="영수증에 적힌 이름">
        <TextField
          name="shop"
          required
          errorMessages={{ valueMissing: noShop }}
          validate={(shop) => (shop.trim() ? undefined : noShop)}
        />
      </Field>
      <div>
        <Button type="submit" style={{ width: "100%" }}>
          저장
        </Button>
        <output style={{ display: "block", marginTop: saved ? 12 : 0 }}>{saved}</output>
      </div>
    </form>
  );
}
