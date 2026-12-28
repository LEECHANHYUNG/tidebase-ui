import type { Meta, StoryObj } from "@storybook/react-vite";
import { Banner, Button, koMessages, MessagesProvider } from "@tidebase-ui/react";
import { useState } from "react";

const meta = {
  title: "Banner",
  component: Banner,
  args: { children: "다음 달부터 예산이 새로 시작돼요." },
  argTypes: { children: { control: "text" } },
  decorators: [
    (Story) => (
      <MessagesProvider messages={koMessages}>
        <div style={{ display: "grid", gap: 12, width: 358, maxWidth: "100%" }}>
          <Story />
        </div>
      </MessagesProvider>
    ),
  ],
} satisfies Meta<typeof Banner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Tones: Story = {
  render: () => (
    <>
      <Banner tone="info">다음 달부터 예산이 새로 시작돼요.</Banner>
      <Banner tone="success">지난달 내역을 모두 가져왔어요.</Banner>
      <Banner tone="warning">이번 달 예산을 90% 썼어요.</Banner>
      <Banner tone="danger">저장하지 못했어요. 연결을 확인해 주세요.</Banner>
    </>
  ),
};

/** Press the button: screen readers interrupt what they say to read it. */
export const AppearsLater: Story = {
  render: function Render() {
    const [isOpen, setOpen] = useState(false);
    return (
      <>
        <Banner tone="danger" open={isOpen} onOpenChange={setOpen}>
          저장하지 못했어요. 연결을 확인해 주세요.
        </Banner>
        <Button onClick={() => setOpen(true)}>저장</Button>
      </>
    );
  },
};

export const LongText: Story = {
  render: () => (
    <Banner tone="warning" style={{ width: 288 }}>
      <strong>이번 달 예산을 90% 썼어요.</strong>
      <br />
      모퉁이 식당 세 번째 골목 안쪽 지점에서 쓴 돈이 가장 많아요.
      가나다라마바사아자차카타파하가나다라
    </Banner>
  ),
};
