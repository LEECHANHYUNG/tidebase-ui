"use client";

import { AmountField, Field, Switch } from "@tidebase-ui/react";
import { useState } from "react";

export default function Value() {
  const [isLimited, setLimited] = useState(true);
  return (
    <div style={{ display: "grid", gap: 20, width: "100%", maxWidth: 360 }}>
      <Field label="한 달 예산 정하기">
        <Switch checked={isLimited} onCheckedChange={setLimited} />
      </Field>
      <Field label="예산">
        <AmountField disabled={!isLimited} defaultValue={300000} />
      </Field>
    </div>
  );
}
