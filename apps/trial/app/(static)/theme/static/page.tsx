import { IconTrial } from "../../../icon-trial";
import { Regions, ThemePicker } from "../../../theme-trial";

export default function Page() {
  return (
    <main>
      <h1>테마 시험: 정적 페이지</h1>
      <ThemePicker />
      {/* Not a <Link>: the browser leaves this page, and "back" brings it back from memory. */}
      <a href="/theme/static?again">다음 페이지로</a>
      <h2>아이콘 버튼</h2>
      <IconTrial />
      <h2>다른 테마인 영역</h2>
      <Regions />
    </main>
  );
}
