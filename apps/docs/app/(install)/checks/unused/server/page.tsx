import { forChecks } from "@/lib/checks";
import { Button } from "../../parts";

export const metadata = forChecks("서버 컴포넌트에서 버튼만 쓰기");

export default function Page() {
  return (
    <main>
      <h1>서버 컴포넌트에서 버튼만 쓰기</h1>
      <Button>저장</Button>
    </main>
  );
}
