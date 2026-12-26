import { Button } from "@tidebase-ui/react";
import Link from "next/link";
import { SaveForm } from "./actions";

const looks = (["bold", "subtle"] as const).flatMap((variant) =>
  (["brand", "neutral", "danger"] as const).map((tone) => ({ variant, tone })),
);

/** Runs on the server only, so what it returns reaches `Button` as a lazy element. */
async function ServerLink() {
  await new Promise((done) => setTimeout(done, 50));
  return <Link href="/scroll" />;
}

/** Stays a server component: it hands `<Link>` to `Button` across the boundary. */
export default async function Page({ searchParams }: PageProps<"/button">) {
  const isDark = (await searchParams).theme === "dark";
  return (
    <main className="button-trial" data-theme={isDark ? "dark" : undefined}>
      <h1>버튼 시험</h1>
      <nav>
        <Link href={isDark ? "/button" : "/button?theme=dark"}>테마 바꾸기</Link>
      </nav>

      <h2>처리 중</h2>
      <SaveForm />

      <h2>링크</h2>
      <div className="row">
        <Button render={<Link href="/edge" />}>화면 끝으로</Button>
        <Button variant="subtle" render={<ServerLink />}>
          서버가 만든 링크
        </Button>
        <Button pending pendingLabel="여는 중" render={<Link href="/edge" />}>
          이동 중
        </Button>
        <Button disabled render={<Link href="/edge" />}>
          못 가는 곳
        </Button>
      </div>

      <h2>모양</h2>
      <div className="row">
        {looks.map((look) => (
          <Button key={`${look.variant} ${look.tone}`} {...look}>
            {look.variant} {look.tone}
          </Button>
        ))}
        <Button size="small">작게</Button>
        <Button disabled>비활성</Button>
      </div>
    </main>
  );
}
