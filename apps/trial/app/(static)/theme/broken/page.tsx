import { Counter, Mismatch, ThemePicker } from "../../../theme-trial";

/** What becomes of the theme when a product has a mistake that makes React start over. */
export default function Page() {
  return (
    <main>
      <h1>테마 시험: hydration 오류가 나는 정적 페이지</h1>
      <ThemePicker />
      <Counter />
      <Mismatch />
    </main>
  );
}
