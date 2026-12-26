"use client";

import { Field, SegmentedControl, SegmentedControlItem } from "@tidebase-ui/react";
import { useState } from "react";

export default function Value() {
  const [period, setPeriod] = useState("month");
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Field
        label="기간"
        description={period === "week" ? "월요일부터 보여 줘요." : "1일부터 보여 줘요."}
      >
        <SegmentedControl value={period} onValueChange={setPeriod}>
          <SegmentedControlItem value="week">이번 주</SegmentedControlItem>
          <SegmentedControlItem value="month">이번 달</SegmentedControlItem>
        </SegmentedControl>
      </Field>
    </div>
  );
}
