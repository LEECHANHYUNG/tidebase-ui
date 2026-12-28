import { Button, koMessages, MessagesProvider } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@tidebase-ui/react/experimental";
import Link from "next/link";
import { Entries, ShopDialog } from "./dialog-trial";

/** Stays a server component: this dialog needs no code of its own in the browser. */
export default async function Page({ searchParams }: PageProps<"/dialog">) {
  const { theme, open } = await searchParams;
  const isDark = theme === "dark";
  return (
    <MessagesProvider messages={koMessages}>
      <main data-theme={isDark ? "dark" : undefined}>
        <h1>대화상자 시험</h1>
        <nav>
          <Link href={isDark ? "/dialog" : "/dialog?theme=dark"}>테마 바꾸기</Link>
        </nav>
        <section>
          <h2>메뉴에서 지우기</h2>
          <Entries />
        </section>
        <section>
          <h2>입력창</h2>
          <ShopDialog />
        </section>
        <section>
          <h2>긴 글</h2>
          <Dialog defaultOpen={open !== undefined}>
            <DialogTrigger
              render={
                <Button variant="subtle" tone="neutral">
                  안내
                </Button>
              }
            />
            <DialogContent>
              <DialogTitle>안내</DialogTitle>
              <DialogClose />
              <DialogDescription>이번 달 내역을 고칠 수 있는 날이에요.</DialogDescription>
              {Array.from({ length: 20 }, (_, index) => (
                <p key={index}>{index + 1}일의 내역은 다음 달 첫날까지 고칠 수 있어요.</p>
              ))}
              <Link href="/list">지난 내역으로</Link>
              <DialogActions>
                <DialogClose render={<Button>확인</Button>} />
              </DialogActions>
            </DialogContent>
          </Dialog>
        </section>
        <div className="space" />
        <div className="space" />
        <p>화면의 끝</p>
      </main>
    </MessagesProvider>
  );
}
