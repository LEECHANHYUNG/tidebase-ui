import { Card, CardTitle } from "@tidebase-ui/react";

export default function Title() {
  return (
    <Card style={{ width: 358 }}>
      <CardTitle size="small" end="지출 40,500원" render={<h3>12월 26일 토요일</h3>} />
      내역 2건
    </Card>
  );
}
