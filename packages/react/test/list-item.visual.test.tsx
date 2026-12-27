import {
  Card,
  CardTitle,
  koMessages,
  ListItem,
  ListItemGroup,
  MessagesProvider,
} from "@tidebase-ui/react";
import { Bus, Download, Soup, Ticket } from "lucide-react";
import { expect } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const day = (
  <MessagesProvider messages={koMessages}>
    <Card style={{ width: 358 }}>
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
          onClick={() => {}}
        >
          새벽김밥
        </ListItem>
        <ListItem
          startIcon={<Ticket />}
          description="여가"
          amount={32000}
          amountSign="minus"
          onClick={() => {}}
        >
          모퉁이책방
        </ListItem>
        <ListItem
          startIcon={<Download />}
          description="수입"
          amount={2850000}
          amountSign="plus"
          onClick={() => {}}
        >
          12월 월급
        </ListItem>
      </ListItemGroup>
    </Card>
  </MessagesProvider>
);

const shares = [
  { name: "식비", amount: 486200 },
  { name: "생활", amount: 271500 },
  { name: "여가", amount: 163000 },
  { name: "교통", amount: 148600 },
  { name: "기타", amount: 115000 },
];

picture(
  "categories",
  <MessagesProvider messages={koMessages}>
    <Card style={{ width: 358 }}>
      <CardTitle>분류별 비율</CardTitle>
      <ListItemGroup>
        {shares.map(({ name, amount }, index) => (
          <ListItem
            key={name}
            startIcon={<Soup />}
            category={(index + 1) as 1 | 2 | 3 | 4 | 5}
            amount={amount}
            amountSign="none"
          >
            {name}
          </ListItem>
        ))}
      </ListItemGroup>
    </Card>
  </MessagesProvider>,
);

picture("day", day);

picture("focus", day, async () => {
  await userEvent.keyboard(TAB + TAB);
  expect(page.getByRole("button").nth(1).element().matches(":focus-visible")).toBe(true);
});

picture("pressed", day, async () => {
  await commands.holdMouse("li:first-child > button", true);
  const button = page.getByRole("button").first().element();
  expect(button.matches(":active")).toBe(true);
});

picture(
  "long text on a narrow screen",
  <MessagesProvider messages={koMessages}>
    <Card style={{ width: 288 }}>
      <CardTitle size="small" end="지출 1,234,567,890,000원">
        12월 26일 토요일
      </CardTitle>
      <ListItemGroup>
        <ListItem startIcon={<Bus />} description="교통" amount={14800} amountSign="minus">
          가나다라마바사아자차카타파하가나다라
        </ListItem>
        <ListItem
          startIcon={<Soup />}
          category={1}
          description="식비"
          amount={1_234_567_890_000}
          amountSign="minus"
        >
          모퉁이 식당 세 번째 골목 안쪽 지점
        </ListItem>
      </ListItemGroup>
    </Card>
  </MessagesProvider>,
);
