import type { Meta, StoryObj } from "@storybook/react-vite";
import { Card, koMessages, MessagesProvider, ProgressBar } from "@tidebase-ui/react";

const meta: Meta<typeof ProgressBar> = {
  title: "ProgressBar",
  component: ProgressBar,
  args: { kind: "meter", label: "이번 달 쓴 돈", value: 1184300, max: 1500000 },
  argTypes: { kind: { control: "inline-radio", options: ["progress", "meter"] } },
  // Every story is on one card, because the bar fills what it is in.
  decorators: [
    (Story) => (
      <MessagesProvider messages={koMessages}>
        <Card style={{ display: "grid", gap: 20, width: 358, maxWidth: "100%" }}>
          <Story />
        </Card>
      </MessagesProvider>
    ),
  ],
};

export default meta;
// Not `typeof meta`: that cannot take props of which some only go together.
type Story = StoryObj<typeof ProgressBar>;

export const Playground: Story = {};

export const Kinds: Story = {
  render: () => (
    <>
      <ProgressBar kind="progress" label="내역 가져오기" value={40} />
      <ProgressBar kind="meter" label="이번 달 쓴 돈" value={1184300} max={1500000} />
    </>
  ),
};

export const Values: Story = {
  render: () => (
    <>
      <ProgressBar kind="meter" label="쓰지 않음" value={0} />
      <ProgressBar kind="meter" label="조금 씀" value={1} />
      <ProgressBar kind="meter" label="거의 다 씀" value={99.7} />
      <ProgressBar kind="meter" label="다 씀" value={100} />
      <ProgressBar kind="meter" label="예산을 넘김" value={1800000} max={1500000} />
      <ProgressBar kind="meter" label="예산이 0원인데 씀" value={5000} max={0} />
      <ProgressBar kind="meter" label="돌려받은 돈이 더 많음" value={-30000} max={300000} />
    </>
  ),
};

export const ValueText: Story = {
  render: () => (
    <ProgressBar
      kind="meter"
      label="이번 달 쓴 돈"
      value={1184300}
      max={1500000}
      valueText="1,500,000원 중 1,184,300원"
    />
  ),
};

export const Indeterminate: Story = {
  render: () => <ProgressBar kind="progress" label="내역 가져오기" indeterminate />,
};

export const WithoutLabel: Story = {
  render: () => (
    <div>
      <div id="spent">이번 달 쓴 돈 1,184,300원</div>
      <ProgressBar kind="meter" aria-labelledby="spent" value={1184300} max={1500000} />
    </div>
  ),
};

export const LongText: Story = {
  render: () => (
    <ProgressBar
      kind="meter"
      label="모퉁이 식당 세 번째 골목 안쪽 지점에서 쓴 돈"
      value={79}
      valueText="1,234,567,890,000원 중 1,184,300원"
    />
  ),
};
