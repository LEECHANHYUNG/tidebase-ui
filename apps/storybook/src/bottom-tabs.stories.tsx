import type { Meta, StoryObj } from "@storybook/react-vite";
import { BottomTabs, BottomTabsItem, type BottomTabsProps } from "@tidebase-ui/react";
import { ChartNoAxesColumn, Menu, Plus, Repeat, Settings } from "lucide-react";

const icons = [<ChartNoAxesColumn />, <Menu />, <Plus />, <Repeat />, <Settings />];

/** The second one shows now. */
const items = (names: string[]) =>
  names.map((name, index) => (
    <BottomTabsItem
      key={name}
      icon={icons[index]}
      current={index === 1}
      render={<a href={`#${name}`} />}
    >
      {name}
    </BottomTabsItem>
  ));

const meta = {
  title: "BottomTabs",
  component: BottomTabs,
  args: { "aria-label": "주요 화면", children: items(["요약", "내역", "추가"]) },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <div style={{ width: 390, maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BottomTabs>;

export default meta;
type Story = StoryObj<BottomTabsProps>;

export const Playground: Story = {};

export const FiveScreens: Story = {
  args: { children: items(["요약", "내역", "추가", "정기", "설정"]) },
};

/** Such as a page that opened from one of them. */
export const NoneCurrent: Story = {
  args: {
    children: ["요약", "내역", "추가"].map((name, index) => (
      <BottomTabsItem key={name} icon={icons[index]} render={<a href={`#${name}`} />}>
        {name}
      </BottomTabsItem>
    )),
  },
};

export const LongText: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 320, maxWidth: "100%" }}>
        <Story />
      </div>
    ),
  ],
  args: { children: items(["분류별 지출 요약", "내역", "Subscriptions", "정기 결제", "설정"]) },
};

/** Scroll in it: the bar stays, and covers nothing at the end. */
export const OnAPage: Story = {
  render: (args) => (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls has to be there for the keyboard.
    <section aria-label="화면" tabIndex={0} style={{ height: 420, overflow: "auto" }}>
      <div style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}>
        <div style={{ paddingInline: 16 }}>
          {Array.from({ length: 16 }, (_, index) => (
            <p key={String(index)}>{`내역 ${index + 1}`}</p>
          ))}
        </div>
        <BottomTabs {...args} />
      </div>
    </section>
  ),
};
