import { forChecks } from "@/lib/checks";
import { Counter } from "./counter";

export const metadata = forChecks("클라이언트 컴포넌트에서 버튼만 쓰기");

export default function Page() {
  return (
    <main>
      <h1>클라이언트 컴포넌트에서 버튼만 쓰기</h1>
      <Counter />
    </main>
  );
}
