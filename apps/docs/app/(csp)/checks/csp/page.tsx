import { Button, themeCookieName, toTheme } from "@tidebase-ui/react";
import { cookies } from "next/headers";
import Link from "next/link";
import Save from "@/examples/button/save";
import { ThemePicker } from "@/examples/theme/picker";
import { forChecks } from "@/lib/checks";

export const metadata = forChecks("엄격한 CSP");

/** With `?unlisted` it has a script that the policy in proxy.ts does not know. */
export default async function Page({ searchParams }: PageProps<"/checks/csp">) {
  const isUnlisted = "unlisted" in (await searchParams);
  const theme = toTheme((await cookies()).get(themeCookieName)?.value);
  return (
    <main>
      <h1>엄격한 CSP</h1>
      <p id="policy">허용하지 않은 스크립트가 실행되지 않았습니다.</p>
      {isUnlisted && (
        <script
          dangerouslySetInnerHTML={{
            __html:
              'document.getElementById("policy").textContent = "허용하지 않은 스크립트가 실행됐습니다!"',
          }}
        />
      )}
      <p>
        <ThemePicker onServer={theme} />
      </p>
      <p>
        <Save />
      </p>
      <p>
        <Button pending>처리 중</Button>
      </p>
      <p>
        <Link href={isUnlisted ? "/checks/csp" : "/checks/csp?unlisted"} prefetch={false}>
          {isUnlisted ? "허용하지 않은 스크립트 빼기" : "허용하지 않은 스크립트 넣기"}
        </Link>
      </p>
    </main>
  );
}
