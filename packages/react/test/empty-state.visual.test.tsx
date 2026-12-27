import { Button, Card, EmptyState } from "@tidebase-ui/react";
import { ReceiptText } from "lucide-react";
import { picture } from "./picture.tsx";

picture(
  "all parts",
  <Card style={{ width: 358 }}>
    <EmptyState
      icon={<ReceiptText />}
      description="쓴 돈을 적으면 여기에 모여요."
      action={<Button size="small">내역 추가</Button>}
    >
      아직 내역이 없어요
    </EmptyState>
  </Card>,
);

picture(
  "long text on a narrow screen",
  <Card style={{ width: 288 }}>
    <EmptyState
      icon={<ReceiptText />}
      description="가나다라마바사아자차카타파하가나다라마바사아자차카타파하"
      action={
        <>
          <Button size="small">조건 모두 지우기</Button>
          <Button size="small" variant="subtle" tone="neutral">
            다른 말로 다시 찾기
          </Button>
        </>
      }
    >
      모퉁이 식당 세 번째 골목 안쪽 지점에서 쓴 내역이 없어요
    </EmptyState>
  </Card>,
);
