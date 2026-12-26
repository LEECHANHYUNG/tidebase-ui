import type { Meta, StoryObj } from "@storybook/react-vite";
import { Icon } from "@tidebase-ui/react";
import { Utensils } from "lucide-react";

const tones = ["neutral", "brand", "success", "warning", "danger", "info"] as const;

const meta = {
  title: "Icon",
  component: Icon,
  args: { children: <Utensils /> },
  argTypes: {
    size: { control: "inline-radio", options: ["small", "medium"] },
    tone: { control: "select", options: tones },
    label: { control: "text" },
    children: { control: false },
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Tones: Story = {
  render: () => (
    <>
      {tones.map((tone) => (
        <Icon key={tone} tone={tone} label={tone}>
          <Utensils />
        </Icon>
      ))}
    </>
  ),
};

/** Next to text, it has the color of the text, and screen readers skip it. */
export const BesideText: Story = {
  render: () => (
    <>
      <span>
        <Icon size="small">
          <Utensils />
        </Icon>{" "}
        식비
      </span>
      <span>
        <Icon>
          <Utensils />
        </Icon>{" "}
        식비
      </span>
    </>
  ),
};
