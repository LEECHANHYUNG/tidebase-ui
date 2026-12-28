import type { Meta, StoryObj } from "@storybook/react-vite";
import { Tabs, TabsList, TabsPanel, type TabsProps, TabsTab, TextField } from "@tidebase-ui/react";

const views = { month: "월별", year: "연도별", category: "분류별" };

const list = (
  <TabsList aria-label="보는 방법">
    {Object.entries(views).map(([value, name]) => (
      <TabsTab key={value} value={value}>
        {name}
      </TabsTab>
    ))}
  </TabsList>
);
const panels = Object.entries(views).map(([value, name]) => (
  <TabsPanel key={value} value={value}>{`${name} 지출이 나오는 자리`}</TabsPanel>
));

const meta = {
  title: "Tabs",
  component: Tabs,
  args: {
    defaultValue: "month",
    children: (
      <>
        {list}
        {panels}
      </>
    ),
  },
  argTypes: {
    orientation: { control: "inline-radio", options: ["horizontal", "vertical"] },
    activation: { control: "inline-radio", options: ["automatic", "manual"] },
    children: { control: false },
  },
  decorators: [
    (Story) => (
      <div
        style={{
          width: 358,
          maxWidth: "100%",
          boxSizing: "border-box",
          padding: "var(--tide-space-card)",
          borderRadius: "var(--tide-radius-card)",
          background: "var(--tide-color-bg-card)",
        }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Tabs>;

export default meta;
/** `Omit` makes one type of the two that a value and a first value have. */
type Story = StoryObj<Omit<TabsProps, never>>;

export const Playground: Story = {};

export const Vertical: Story = { args: { orientation: "vertical" } };

/** Arrow keys only move focus. Space or Enter shows the content. */
export const Manual: Story = { args: { activation: "manual" } };

export const OneDisabled: Story = {
  args: {
    children: (
      <>
        <TabsList aria-label="보는 방법">
          <TabsTab value="month">월별</TabsTab>
          <TabsTab value="week" disabled>
            주별
          </TabsTab>
          <TabsTab value="year">연도별</TabsTab>
        </TabsList>
        {panels}
      </>
    ),
  },
};

export const Links: Story = {
  args: {
    children: (
      <>
        <TabsList aria-label="보는 방법">
          {Object.entries(views).map(([value, name]) => (
            <TabsTab key={value} value={value} render={<a href={`#${value}`} />}>
              {name}
            </TabsTab>
          ))}
        </TabsList>
        {panels}
      </>
    ),
  },
};

/** Type something, and look at another tab in between. */
export const KeptContent: Story = {
  args: {
    children: (
      <>
        {list}
        {Object.entries(views).map(([value, name]) => (
          <TabsPanel key={value} value={value} keepMounted>
            <TextField aria-label={`${name} 메모`} placeholder={`${name} 메모`} />
          </TabsPanel>
        ))}
      </>
    ),
  },
};

const months = Array.from({ length: 12 }, (_, index) => `${index + 1}`);

export const MoreThanFit: Story = {
  args: {
    defaultValue: "9",
    children: (
      <>
        <TabsList aria-label="달">
          {months.map((month) => (
            <TabsTab key={month} value={month}>{`${month}월`}</TabsTab>
          ))}
        </TabsList>
        {months.map((month) => (
          <TabsPanel key={month} value={month}>{`${month}월에 쓴 돈`}</TabsPanel>
        ))}
      </>
    ),
  },
};

export const LongText: Story = {
  args: {
    orientation: "vertical",
    defaultValue: "a",
    children: (
      <>
        <TabsList aria-label="보는 방법">
          <TabsTab value="a">지난달과 견주어 보기</TabsTab>
          <TabsTab value="b">가나다라마바사아자차카타파하</TabsTab>
        </TabsList>
        <TabsPanel value="a">지난달보다 32,000원 덜 썼어요.</TabsPanel>
        <TabsPanel value="b">한 낱말이 길어도 칸 안에 들어온다.</TabsPanel>
      </>
    ),
  },
};
