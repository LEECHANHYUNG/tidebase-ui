import { Card, ProgressBar } from "@tidebase-ui/react";

export default function Indeterminate() {
  return (
    <Card style={{ width: 358 }}>
      <ProgressBar kind="progress" label="지난달 내역 가져오기" indeterminate />
    </Card>
  );
}
