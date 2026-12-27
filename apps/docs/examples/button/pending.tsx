import { Button } from "@tidebase-ui/react";

export default function Pending() {
  return (
    <>
      <Button pending>저장</Button>
      <Button variant="subtle" pending pendingLabel="보내는 중">
        보내기
      </Button>
    </>
  );
}
