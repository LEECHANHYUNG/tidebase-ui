import { Card, CardTitle } from "@tidebase-ui/react";

export default function Size() {
  return (
    <>
      <Card style={{ width: 358 }}>
        <CardTitle size="medium">medium</CardTitle>
        남은 6일 동안 하루에 52,616원까지 쓸 수 있어요.
      </Card>
      <Card style={{ width: 358 }}>
        <CardTitle size="small">small</CardTitle>
        남은 6일 동안 하루에 52,616원까지 쓸 수 있어요.
      </Card>
    </>
  );
}
