import { Card, ProgressBar } from "@tidebase-ui/react";

export default function Progress() {
  return (
    <Card style={{ width: 358 }}>
      <ProgressBar kind="progress" label="영수증 올리기" value={2} max={5} />
    </Card>
  );
}
