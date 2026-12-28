import { Button, Card, EmptyState } from "@tidebase-ui/react";
import { ReceiptText } from "lucide-react";

export default function Basic() {
  return (
    <Card style={{ width: 358 }}>
      <EmptyState
        icon={<ReceiptText />}
        description="쓴 돈을 적으면 여기에 모여요."
        action={<Button size="small">내역 추가</Button>}
      >
        아직 내역이 없어요
      </EmptyState>
    </Card>
  );
}
