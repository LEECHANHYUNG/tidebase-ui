import {
  Badge,
  Card,
  CardTitle,
  koMessages,
  ListItem,
  ListItemGroup,
  MessagesProvider,
} from "@tidebase-ui/react";
import { Bus, Download, Soup, Ticket } from "lucide-react";
import Link from "next/link";
import { PressTrial } from "./press-trial";

/** Stays a server component: only the row that runs an action is not. */
export default async function Page({ searchParams }: PageProps<"/list">) {
  const isDark = (await searchParams).theme === "dark";
  const here = isDark ? "/list?theme=dark" : "/list";
  return (
    <main className="form-trial list-trial" data-theme={isDark ? "dark" : undefined}>
      <h1>목록 시험</h1>
      <nav>
        <Link href={isDark ? "/list" : "/list?theme=dark"}>테마 바꾸기</Link>
      </nav>
      <MessagesProvider messages={koMessages}>
        <div className="form">
          <Card>
            <CardTitle size="small" end="지출 40,500원">
              12월 26일 토요일
            </CardTitle>
            <ListItemGroup>
              <ListItem
                startIcon={<Soup />}
                category={1}
                description="식비"
                amount={8500}
                amountSign="minus"
                render={<Link href={`${here}#kimbap`} />}
              >
                새벽김밥
              </ListItem>
              <ListItem
                startIcon={<Download />}
                description="수입"
                amount={2850000}
                amountSign="plus"
                render={<Link href={`${here}#salary`} />}
              >
                12월 월급
              </ListItem>
              <PressTrial />
            </ListItemGroup>
          </Card>
          <Card>
            <CardTitle end={<Badge tone="danger">예산 넘음</Badge>} render={<h3>긴 글</h3>} />
            <ListItemGroup>
              <ListItem
                startIcon={<Bus />}
                category={4}
                description="교통"
                amount={14800}
                amountSign="minus"
              >
                가나다라마바사아자차카타파하가나다라마바사아자차카타파하
              </ListItem>
              <ListItem
                startIcon={<Ticket />}
                category={3}
                description="여가"
                amount={1_234_567_890_000}
                amountSign="minus"
              >
                모퉁이 식당 세 번째 골목 안쪽 지점
              </ListItem>
            </ListItemGroup>
          </Card>
        </div>
      </MessagesProvider>
    </main>
  );
}
