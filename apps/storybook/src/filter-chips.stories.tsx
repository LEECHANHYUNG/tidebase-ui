import type { Meta, StoryObj } from "@storybook/react-vite";
import { FilterChips, FilterChipsItem } from "@tidebase-ui/react";
import { Bus, Soup } from "lucide-react";
import { useState } from "react";

const items = ["식비", "생활", "여가", "교통", "기타"].map((name) => (
  <FilterChipsItem key={name} value={name}>
    {name}
  </FilterChipsItem>
));

const meta = {
  title: "FilterChips",
  component: FilterChips,
  args: { "aria-label": "분류", defaultValue: ["식비"], children: items },
  argTypes: { disabled: { control: "boolean" }, children: { control: false } },
} satisfies Meta<typeof FilterChips>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const NothingChosen: Story = { args: { defaultValue: [] } };

export const WithIcons: Story = {
  args: {
    children: (
      <>
        <FilterChipsItem value="식비" startIcon={<Soup />}>
          식비
        </FilterChipsItem>
        <FilterChipsItem value="교통" startIcon={<Bus />}>
          교통
        </FilterChipsItem>
      </>
    ),
  },
};

export const Disabled: Story = { args: { disabled: true } };

export const OneChipDisabled: Story = {
  args: {
    defaultValue: ["켬"],
    children: (
      <>
        <FilterChipsItem value="켬" disabled>
          켠 채로 비활성
        </FilterChipsItem>
        <FilterChipsItem value="끔" disabled>
          끈 채로 비활성
        </FilterChipsItem>
        <FilterChipsItem value="그냥">누를 수 있음</FilterChipsItem>
      </>
    ),
  },
};

export const NarrowScreen: Story = {
  render: (args) => (
    <div style={{ width: 288 }}>
      <FilterChips {...args} />
    </div>
  ),
};

/** The product keeps the value. */
export const HeldByTheProduct: Story = {
  render: function Render() {
    const [value, setValue] = useState<string[]>([]);
    return (
      <>
        <FilterChips aria-label="분류" value={value} onValueChange={setValue}>
          {items}
        </FilterChips>
        <output>{value.join(", ") || "모두"}</output>
      </>
    );
  },
};
