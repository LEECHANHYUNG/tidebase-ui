import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Badge,
  Card,
  CardTitle,
  koMessages,
  ListItem,
  ListItemGroup,
  MessagesProvider,
} from "@tidebase-ui/react";
import { Bus, Download, LayoutGrid, ShoppingBasket, Soup, Ticket } from "lucide-react";
import { useState } from "react";

const meta: Meta<typeof ListItem> = {
  title: "ListItem",
  component: ListItem,
  args: {
    children: "새벽김밥",
    description: "식비",
    startIcon: <Soup />,
    amount: 8500,
    amountSign: "minus",
  },
  argTypes: {
    children: { control: "text" },
    description: { control: "text" },
    startIcon: { control: false },
    category: { control: "select", options: [undefined, 1, 2, 3, 4, 5] },
    amount: { control: "number" },
    amountSign: { control: "select", options: ["minus", "plus", "none"] },
    render: { control: false },
  },
  // Every story fills one list.
  decorators: [
    (Story) => (
      <MessagesProvider messages={koMessages}>
        <Card style={{ width: 358, maxWidth: "100%" }}>
          <CardTitle size="small" end="지출 40,500원">
            12월 26일 토요일
          </CardTitle>
          <ListItemGroup>
            <Story />
          </ListItemGroup>
        </Card>
      </MessagesProvider>
    ),
  ],
};

export default meta;
// Not `typeof meta`: that cannot take props of which some only go together.
type Story = StoryObj<typeof ListItem>;

export const Playground: Story = {};

export const Links: Story = {
  render: () => (
    <>
      <ListItem
        startIcon={<Soup />}
        description="식비"
        amount={8500}
        amountSign="minus"
        render={<a href="#1">새벽김밥</a>}
      >
        새벽김밥
      </ListItem>
      <ListItem
        startIcon={<Download />}
        description="수입"
        amount={2850000}
        amountSign="plus"
        render={<a href="#2">12월 월급</a>}
      >
        12월 월급
      </ListItem>
    </>
  ),
};

export const Buttons: Story = {
  render: function Render() {
    const [count, setCount] = useState(0);
    return (
      <ListItem
        startIcon={<Ticket />}
        description={`${count}번 누름`}
        amount={32000}
        amountSign="minus"
        onClick={() => setCount(count + 1)}
      >
        모퉁이책방
      </ListItem>
    );
  },
};

export const Categories: Story = {
  render: () => (
    <>
      <ListItem startIcon={<Soup />} category={1} amount={486200} amountSign="none">
        식비
      </ListItem>
      <ListItem startIcon={<ShoppingBasket />} category={2} amount={271500} amountSign="none">
        생활
      </ListItem>
      <ListItem startIcon={<Ticket />} category={3} amount={163000} amountSign="none">
        여가
      </ListItem>
      <ListItem startIcon={<Bus />} category={4} amount={148600} amountSign="none">
        교통
      </ListItem>
      <ListItem startIcon={<LayoutGrid />} category={5} amount={115000} amountSign="none">
        기타
      </ListItem>
    </>
  ),
};

/** Press one: the card still shows around the color of the category. */
export const CategoriesToPress: Story = {
  render: () => (
    <>
      {([1, 2, 3, 4, 5] as const).map((category) => (
        <ListItem key={category} startIcon={<Soup />} category={category} onClick={() => {}}>
          {`분류 ${category}`}
        </ListItem>
      ))}
    </>
  ),
};

export const Parts: Story = {
  render: () => (
    <>
      <ListItem>제목만</ListItem>
      <ListItem description="아이콘과 금액이 없는 줄">제목과 설명</ListItem>
      <ListItem startIcon={<Soup />} description={<Badge tone="warning">확인 중</Badge>}>
        설명 자리에 배지
      </ListItem>
      <ListItem amount={12.5} amountSign="minus" currency="USD">
        다른 통화
      </ListItem>
      <ListItem amount={12.5} amountSign="minus" currency="USD" currencyLabel="달러">
        통화를 글자로
      </ListItem>
    </>
  ),
};

export const LongText: Story = {
  decorators: [
    (Story) => (
      <li style={{ width: 272, listStyle: "none" }}>
        <ListItemGroup style={{ margin: 0 }}>
          <Story />
        </ListItemGroup>
      </li>
    ),
  ],
  render: () => (
    <>
      <ListItem startIcon={<Soup />} description="식비" amount={8500} amountSign="minus">
        가나다라마바사아자차카타파하가나다라마바사아자차카타파하
      </ListItem>
      <ListItem
        startIcon={<Ticket />}
        description="여가"
        amount={1_234_567_890_000}
        amountSign="minus"
      >
        모퉁이 식당 세 번째 골목 안쪽 지점
      </ListItem>
    </>
  ),
};
