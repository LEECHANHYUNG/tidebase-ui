import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, type ButtonProps } from "@tidebase-ui/react";
import { useState } from "react";

const tones = ["brand", "neutral", "danger"] as const;

const meta = {
  title: "Button",
  component: Button,
  args: { children: "저장" },
  argTypes: {
    variant: { control: "inline-radio", options: ["bold", "subtle"] },
    tone: { control: "inline-radio", options: tones },
    size: { control: "inline-radio", options: ["medium", "small"] },
    pending: { control: "boolean" },
    pendingLabel: { control: "text" },
    disabled: { control: "boolean" },
    render: { control: false },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every meaning of the button, once, with the same props. */
const EveryTone = (props: ButtonProps) =>
  tones.map((tone) => (
    <Button key={tone} {...props} tone={tone}>
      {tone}
    </Button>
  ));

export const Playground: Story = {};

export const Bold: Story = { render: () => <EveryTone variant="bold" /> };

export const Subtle: Story = { render: () => <EveryTone variant="subtle" /> };

export const Small: Story = {
  render: () => (
    <>
      <EveryTone size="small" />
      <EveryTone size="small" variant="subtle" />
    </>
  ),
};

export const Disabled: Story = {
  render: () => (
    <>
      <EveryTone disabled />
      <EveryTone disabled variant="subtle" />
    </>
  ),
};

export const Pending: Story = {
  render: () => (
    <>
      <EveryTone pending pendingLabel="처리 중" />
      <EveryTone pending pendingLabel="처리 중" variant="subtle" />
    </>
  ),
};

/** Press it, then try again with the mouse, Enter and Space. */
export const PendingAfterPress: Story = {
  render: function Render() {
    const [pending, setPending] = useState(false);
    const [count, setCount] = useState(0);
    return (
      <>
        <Button
          pending={pending}
          pendingLabel="처리 중"
          onClick={() => {
            setPending(true);
            setCount(count + 1);
            setTimeout(() => setPending(false), 2000);
          }}
        >
          저장
        </Button>
        <output>{count}번 실행</output>
      </>
    );
  },
};

export const AsLink: Story = {
  render: () => (
    <>
      <Button render={<a href="#history" />}>내역 보기</Button>
      <Button pending pendingLabel="처리 중" render={<a href="#history" />}>
        처리 중인 링크
      </Button>
      <Button disabled render={<a href="#history" />}>
        비활성 링크
      </Button>
    </>
  ),
};

export const LongText: Story = {
  render: () => (
    <div style={{ width: 180 }}>
      <Button>이번 달 소비 내역을 파일로 내보내기</Button>
    </div>
  ),
};
