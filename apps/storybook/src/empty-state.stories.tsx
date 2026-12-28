import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Card, EmptyState } from "@tidebase-ui/react";
import { ReceiptText, SearchX } from "lucide-react";

const meta = {
  title: "EmptyState",
  component: EmptyState,
  args: {
    children: "아직 내역이 없어요",
    description: "쓴 돈을 적으면 여기에 모여요.",
    icon: <ReceiptText />,
    action: <Button size="small">내역 추가</Button>,
  },
  argTypes: {
    children: { control: "text" },
    description: { control: "text" },
    icon: { control: false },
    action: { control: false },
    render: { control: false },
  },
  decorators: [
    (Story) => (
      <Card style={{ width: 358, maxWidth: "100%" }}>
        <Story />
      </Card>
    ),
  ],
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const OnlyTitle: Story = {
  args: { description: undefined, icon: undefined, action: undefined },
};

export const TwoButtons: Story = {
  args: {
    children: "맞는 내역이 없어요",
    description: "조건을 줄이거나 다른 말로 찾아 보세요.",
    icon: <SearchX />,
    action: (
      <>
        <Button size="small">조건 지우기</Button>
        <Button size="small" variant="subtle" tone="neutral">
          다시 찾기
        </Button>
      </>
    ),
  },
};

export const OtherHeading: Story = {
  args: { children: undefined, render: <h3>아직 내역이 없어요</h3> },
};

export const LongText: Story = {
  args: {
    children: "2026년 12월에 모퉁이 식당 세 번째 골목 안쪽 지점에서 쓴 내역이 없어요",
    description: "가나다라마바사아자차카타파하가나다라마바사아자차카타파하",
  },
};
