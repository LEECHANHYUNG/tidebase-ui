import { themeCookieName, toTheme } from "@tidebase-ui/react";
import { cookies } from "next/headers";
import { IconTrial } from "../../../icon-trial";
import { Regions, ThemePicker } from "../../../theme-trial";

export default async function Page() {
  const theme = toTheme((await cookies()).get(themeCookieName)?.value);
  return (
    <main>
      <h1>테마 시험: 서버 페이지</h1>
      <ThemePicker onServer={theme} />
      <h2>아이콘 버튼</h2>
      <IconTrial />
      <h2>다른 테마인 영역</h2>
      <Regions />
    </main>
  );
}
