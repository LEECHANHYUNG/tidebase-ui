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
import { Soup, Ticket } from "lucide-react";

const meta = {
  title: "Card",
  component: Card,
  args: {
    children: (
      <>
        <CardTitle>남은 예산</CardTitle>
        남은 6일 동안 하루에 52,616원까지 쓸 수 있어요.
      </>
    ),
  },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <MessagesProvider messages={koMessages}>
        <div style={{ width: 358, maxWidth: "100%" }}>
          <Story />
        </div>
      </MessagesProvider>
    ),
  ],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutTitle: Story = { args: { children: "제목이 없는 카드" } };

export const TitleSizes: Story = {
  render: () => (
    <Card>
      <CardTitle end="지출 40,500원">기본 크기의 제목</CardTitle>
      <CardTitle size="small" end="지출 40,500원">
        작은 제목
      </CardTitle>
      <CardTitle end={<Badge tone="danger">예산 넘음</Badge>}>끝에 배지</CardTitle>
    </Card>
  ),
};

/** The text of the heading is in `render`, and its size stays the same. */
export const OtherHeading: Story = {
  render: () => (
    <Card>
      <CardTitle render={<h4>h4로 그린 제목</h4>} />
    </Card>
  ),
};

export const WithList: Story = {
  render: () => (
    <Card>
      <CardTitle size="small" end="지출 40,500원">
        12월 26일 토요일
      </CardTitle>
      <ListItemGroup>
        <ListItem startIcon={<Soup />} description="식비" amount={8500} amountSign="minus">
          새벽김밥
        </ListItem>
        <ListItem startIcon={<Ticket />} description="여가" amount={32000} amountSign="minus">
          모퉁이책방
        </ListItem>
      </ListItemGroup>
    </Card>
  ),
};

export const LongText: Story = {
  render: () => (
    <div style={{ width: 288 }}>
      <Card>
        <CardTitle end="지출 1,234,567,890,000원">
          이번 달에 가장 많이 쓴 분류와 그다음 분류
        </CardTitle>
        가나다라마바사아자차카타파하가나다라마바사아자차카타파하
      </Card>
    </div>
  ),
};
