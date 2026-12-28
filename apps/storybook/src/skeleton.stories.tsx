import type { Meta, StoryObj } from "@storybook/react-vite";
import { Card, koMessages, MessagesProvider, Skeleton, SkeletonGroup } from "@tidebase-ui/react";

const meta = {
  title: "Skeleton",
  component: Skeleton,
  argTypes: { variant: { control: "inline-radio", options: ["text", "box"] } },
  decorators: [
    (Story) => (
      <MessagesProvider messages={koMessages}>
        <SkeletonGroup style={{ width: 358, maxWidth: "100%" }}>
          <Story />
        </SkeletonGroup>
      </MessagesProvider>
    ),
  ],
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Lines: Story = {
  render: () => (
    <Card>
      <Skeleton style={{ width: "40%" }} />
      <Skeleton />
      <Skeleton style={{ width: "70%" }} />
    </Card>
  ),
};

export const Boxes: Story = {
  render: () => (
    <Card style={{ display: "grid", gap: 12 }}>
      <Skeleton variant="box" />
      <Skeleton variant="box" style={{ width: 120, height: 44 }} />
    </Card>
  ),
};

/** Without a card, right on the page. */
export const OnThePage: Story = {
  render: () => (
    <>
      <Skeleton style={{ width: "40%" }} />
      <Skeleton variant="box" />
    </>
  ),
};
