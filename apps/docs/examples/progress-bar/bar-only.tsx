import { Card, CardTitle, ProgressBar } from "@tidebase-ui/react";

export default function BarOnly() {
  return (
    <Card style={{ width: 358 }}>
      <CardTitle id="spent" end="1,184,300원">
        이번 달 쓴 돈
      </CardTitle>
      <ProgressBar kind="meter" aria-labelledby="spent" value={1184300} max={1500000} />
    </Card>
  );
}
