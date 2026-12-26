import { Button } from "@tidebase-ui/react";
import { forChecks } from "@/lib/checks";

export const metadata = forChecks("설치 안내대로 만든 화면");

export default function Page() {
  return (
    <main>
      <h1>설치 안내대로 만든 화면</h1>
      <Button pending>저장</Button> <Button variant="subtle">취소</Button>
    </main>
  );
}
