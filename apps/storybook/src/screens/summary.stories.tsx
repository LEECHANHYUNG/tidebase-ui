import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  december,
  expensiveDecember,
  overspentDecember,
  today,
  unspentDecember,
} from "./sample-data";
import { Summary } from "./summary";
import { ko, longEnglish } from "./texts";

const meta = {
  title: "Screens/Summary",
  component: Summary,
  args: { texts: ko, today, month: december },
  // Texts and sums that belong together, so there is nothing to try out one by one.
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof Summary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = { args: { month: undefined } };

export const LargeAmounts: Story = { args: { month: expensiveDecember } };

export const OverBudget: Story = { args: { month: overspentDecember } };

export const NothingSpent: Story = { args: { month: unspentDecember } };

export const LongEnglish: Story = { args: { texts: longEnglish } };
