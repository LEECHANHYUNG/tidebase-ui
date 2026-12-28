import { Card, ProgressBar } from "@tidebase-ui/react";

export default function ValueText() {
  return (
    <Card style={{ width: 358 }}>
      <ProgressBar
        kind="meter"
        label="이번 달 쓴 돈"
        value={1184300}
        max={1500000}
        valueText="1,500,000원 중 1,184,300원"
      />
    </Card>
  );
}
