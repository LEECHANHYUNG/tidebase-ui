import { Card, ProgressBar } from "@tidebase-ui/react";

export default function Over() {
  return (
    <Card style={{ display: "grid", gap: 20, width: 358 }}>
      <ProgressBar kind="meter" label="식비" value={1800000} max={1500000} />
      <ProgressBar kind="meter" label="예산이 0원인 여행" value={5000} max={0} />
    </Card>
  );
}
