import { IconTrial } from "../../../icon-trial";
import { Regions, ThemePicker } from "../../../theme-trial";

export default function Page() {
  return (
    <main>
      <h1>테마 시험: 정적 페이지</h1>
      <ThemePicker />
      <h2>아이콘 버튼</h2>
      <IconTrial />
      <h2>다른 테마인 영역</h2>
      <Regions />
    </main>
  );
}
