import type { Meta, StoryObj } from "@storybook/react-vite";
import { Field, Textarea } from "@tidebase-ui/react";

const meta = {
  title: "Textarea",
  component: Textarea,
  args: { "aria-label": "메모", placeholder: "무엇을 샀나요?" },
  argTypes: {
    rows: { control: "number" },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    required: { control: "boolean" },
    placeholder: { control: "text" },
  },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Filled: Story = { args: { defaultValue: "친구와 점심\n커피는 따로 계산" } };

export const OneRow: Story = { args: { rows: 1 } };

export const ReadOnly: Story = { args: { readOnly: true, defaultValue: "친구와 점심" } };

export const Disabled: Story = { args: { disabled: true, defaultValue: "친구와 점심" } };

export const WithError: Story = {
  render: () => (
    <Field label="메모" error="100자까지 적을 수 있어요.">
      <Textarea defaultValue="친구와 점심" />
    </Field>
  ),
};
