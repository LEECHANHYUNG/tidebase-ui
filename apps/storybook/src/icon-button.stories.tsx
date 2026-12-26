import type { Meta, StoryObj } from "@storybook/react-vite";
import { IconButton, type IconButtonProps } from "@tidebase-ui/react";
import { Plus } from "lucide-react";

const tones = ["brand", "neutral", "danger"] as const;

const meta = {
  title: "IconButton",
  component: IconButton,
  args: { label: "더하기", children: <Plus /> },
  argTypes: {
    variant: { control: "inline-radio", options: ["bold", "subtle"] },
    tone: { control: "inline-radio", options: tones },
    pending: { control: "boolean" },
    pendingLabel: { control: "text" },
    disabled: { control: "boolean" },
    children: { control: false },
    render: { control: false },
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every look of the button, with the same props. */
const EveryLook = (props: Omit<IconButtonProps, "label" | "children">) =>
  (["bold", "subtle"] as const).flatMap((variant) =>
    tones.map((tone) => (
      <IconButton
        key={`${variant} ${tone}`}
        {...props}
        variant={variant}
        tone={tone}
        label={`${variant} ${tone}`}
      >
        <Plus />
      </IconButton>
    )),
  );

export const Playground: Story = {};

export const Looks: Story = { render: () => <EveryLook /> };

export const Disabled: Story = { render: () => <EveryLook disabled /> };

export const Pending: Story = { render: () => <EveryLook pending pendingLabel="처리 중" /> };

export const AsLink: Story = { render: () => <EveryLook render={<a href="#history" />} /> };

/** The icon of a product, which no library has. */
export const OwnIcon: Story = {
  render: () => (
    <IconButton label="동전">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8" strokeLinecap="round" />
      </svg>
    </IconButton>
  ),
};
