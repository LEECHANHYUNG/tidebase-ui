import { Button } from "@tidebase-ui/react";

export default function Disabled() {
  return (
    <>
      <Button disabled>저장</Button>
      <Button variant="subtle" disabled>
        취소
      </Button>
    </>
  );
}
