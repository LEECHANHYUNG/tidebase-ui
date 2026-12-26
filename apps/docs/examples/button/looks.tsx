import { Button } from "@tidebase-ui/react";

export default function Looks() {
  return (
    <>
      <Button>저장</Button>
      <Button tone="neutral">다음</Button>
      <Button tone="danger">모두 지우기</Button>
      <Button variant="subtle">더 보기</Button>
      <Button variant="subtle" tone="neutral">
        취소
      </Button>
      <Button variant="subtle" tone="danger">
        지우기
      </Button>
      <Button size="small">작게</Button>
    </>
  );
}
