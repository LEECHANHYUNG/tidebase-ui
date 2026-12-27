import { Button, Card, EmptyState } from "@tidebase-ui/react";
import { SearchX } from "lucide-react";

export default function TwoButtons() {
  return (
    <Card style={{ width: 358 }}>
      <EmptyState
        icon={<SearchX />}
        description="조건을 줄이거나 다른 말로 찾아 보세요."
        action={
          <>
            <Button size="small">조건 지우기</Button>
            <Button size="small" variant="subtle" tone="neutral">
              다시 찾기
            </Button>
          </>
        }
        render={<h3>맞는 내역이 없어요</h3>}
      />
    </Card>
  );
}
