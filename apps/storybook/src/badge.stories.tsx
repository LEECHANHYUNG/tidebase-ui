import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "@tidebase-ui/react";
import { Check, CircleAlert, Info, Repeat, TriangleAlert, Wallet } from "lucide-react";

const meta = {
  title: "Badge",
  component: Badge,
  args: { children: "정기 결제" },
  argTypes: { children: { control: "text" }, startIcon: { control: false } },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Tones: Story = {
  render: () => (
    <>
      <Badge>정기 결제</Badge>
      <Badge tone="brand">새 분류</Badge>
      <Badge tone="success">수입</Badge>
      <Badge tone="warning">예산 90%</Badge>
      <Badge tone="danger">예산 넘음</Badge>
      <Badge tone="info">확인 중</Badge>
    </>
  ),
};

export const WithIcons: Story = {
  render: () => (
    <>
      <Badge startIcon={<Repeat />}>정기 결제</Badge>
      <Badge tone="brand" startIcon={<Wallet />}>
        새 분류
      </Badge>
      <Badge tone="success" startIcon={<Check />}>
        수입
      </Badge>
      <Badge tone="warning" startIcon={<TriangleAlert />}>
        예산 90%
      </Badge>
      <Badge tone="danger" startIcon={<CircleAlert />}>
        예산 넘음
      </Badge>
      <Badge tone="info" startIcon={<Info />}>
        확인 중
      </Badge>
    </>
  ),
};

export const LongText: Story = {
  render: () => (
    <div style={{ width: 140 }}>
      <Badge startIcon={<Repeat />}>매달 같은 날에 나가는 정기 결제</Badge>
    </div>
  ),
};
