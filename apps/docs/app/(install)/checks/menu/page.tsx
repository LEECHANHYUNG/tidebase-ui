import { forChecks } from "@/lib/checks";
import { EditMenu } from "./edit-menu";

export const metadata = forChecks("메뉴 쓰기");

export default function Page() {
  return (
    <main>
      <h1>메뉴 쓰기</h1>
      <EditMenu />
    </main>
  );
}
