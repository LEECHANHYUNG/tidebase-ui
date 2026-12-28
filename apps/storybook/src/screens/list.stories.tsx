import type { Meta, StoryObj } from "@storybook/react-vite";
import { List } from "./list";
import { expensiveTransactions, longEnglishTransactions, transactions } from "./sample-data";
import { ko, longEnglish } from "./texts";

const meta = {
  title: "Screens/List",
  component: List,
  args: { texts: ko, transactions },
  // Texts and transactions that belong together, so there is nothing to try out one by one.
  parameters: { controls: { disable: true } },
} satisfies Meta<typeof List>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NothingFound: Story = { args: { query: "우주선" } };

export const LargeAmounts: Story = { args: { transactions: expensiveTransactions } };

export const LongEnglish: Story = {
  args: { texts: longEnglish, transactions: longEnglishTransactions },
};
