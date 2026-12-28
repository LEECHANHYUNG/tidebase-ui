import {
  Banner,
  Button,
  Card,
  CardTitle,
  EmptyState,
  koMessages,
  MessagesProvider,
  ProgressBar,
  Skeleton,
  SkeletonGroup,
} from "@tidebase-ui/react";
import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HiddenTrial, LoadTrial, SaveTrial } from "./status-trial";

/** Stays a server component: only what appears later is not. */
export default async function Page({ searchParams }: PageProps<"/status">) {
  const isDark = (await searchParams).theme === "dark";
  return (
    <main className="form-trial status-trial" data-theme={isDark ? "dark" : undefined}>
      <h1>상태 시험</h1>
      <nav>
        <Link href={isDark ? "/status" : "/status?theme=dark"}>테마 바꾸기</Link>
      </nav>
      <MessagesProvider messages={koMessages}>
        <div className="form">
          <Banner tone="danger">처음부터 있던 배너예요.</Banner>
          <SaveTrial />
          <Card>
            <CardTitle>이번 달 예산</CardTitle>
            <div className="form">
              <ProgressBar kind="meter" label="쓴 돈" value={1184300} max={1500000} />
              <ProgressBar kind="meter" label="넘긴 예산" value={1800000} max={1500000} />
              <ProgressBar kind="meter" label="0원 예산" value={5000} max={0} />
              <ProgressBar kind="progress" label="올린 영수증" value={40} />
              <ProgressBar kind="progress" label="내역 가져오기" indeterminate />
            </div>
          </Card>
          <Suspense
            fallback={
              <SkeletonGroup label="지난달 내역 불러오는 중">
                <Card>
                  <Skeleton />
                  <Skeleton variant="box" />
                </Card>
              </SkeletonGroup>
            }
          >
            <LastMonth />
          </Suspense>
          <LoadTrial />
          <HiddenTrial />
          <Card>
            <EmptyState
              icon={<ReceiptText />}
              description="쓴 돈을 적으면 여기에 모여요."
              action={
                <Button size="small" render={<Link href="/list" />}>
                  내역 보기
                </Button>
              }
              render={<h3>아직 내역이 없어요</h3>}
            />
          </Card>
        </div>
      </MessagesProvider>
    </main>
  );
}

/** The server sends it a moment after the rest of the page. */
async function LastMonth() {
  await connection();
  await new Promise((done) => setTimeout(done, 1500));
  return <Banner tone="warning">늦게 도착한 배너예요.</Banner>;
}
