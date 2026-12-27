import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  Field,
  koMessages,
  MessagesProvider,
  SegmentedControl,
  SegmentedControlItem,
  type SegmentedControlProps,
} from "@tidebase-ui/react";
import { ArrowDownToLine, Bus, Shapes, ShoppingBasket, Soup, Ticket } from "lucide-react";
import type { ReactNode } from "react";

const kinds = (
  <>
    <SegmentedControlItem value="out">지출</SegmentedControlItem>
    <SegmentedControlItem value="in" startIcon={<ArrowDownToLine />}>
      수입
    </SegmentedControlItem>
  </>
);
const categories = (
  <>
    <SegmentedControlItem value="food" startIcon={<Soup />}>
      식비
    </SegmentedControlItem>
    <SegmentedControlItem value="living" startIcon={<ShoppingBasket />}>
      생활
    </SegmentedControlItem>
    <SegmentedControlItem value="leisure" startIcon={<Ticket />}>
      여가
    </SegmentedControlItem>
    <SegmentedControlItem value="transport" startIcon={<Bus />}>
      교통
    </SegmentedControlItem>
    <SegmentedControlItem value="other" startIcon={<Shapes />}>
      기타
    </SegmentedControlItem>
  </>
);

/** What the design puts it on. */
const Card = ({ children, width = 358 }: { children: ReactNode; width?: number }) => (
  <div
    style={{
      display: "grid",
      gap: 20,
      width,
      maxWidth: "100%",
      boxSizing: "border-box",
      padding: "var(--tide-space-card)",
      borderRadius: "var(--tide-radius-card)",
      background: "var(--tide-color-bg-card)",
    }}
  >
    {children}
  </div>
);

const meta = {
  title: "SegmentedControl",
  component: SegmentedControl,
  args: { "aria-label": "종류", defaultValue: "out", children: kinds },
  argTypes: {
    variant: { control: "inline-radio", options: ["segments", "chips"] },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    required: { control: "boolean" },
    children: { control: false },
  },
  decorators: [
    (Story) => (
      <MessagesProvider messages={koMessages}>
        <Card>
          <Story />
        </Card>
      </MessagesProvider>
    ),
  ],
} satisfies Meta<typeof SegmentedControl>;

export default meta;
/** `Omit` makes one type of the two that a value and a first value have. */
type Story = StoryObj<Omit<SegmentedControlProps, never>>;

export const Playground: Story = {};

export const Chips: Story = {
  args: { variant: "chips", defaultValue: "food", children: categories },
};

export const InField: Story = {
  render: () => (
    <>
      <Field label="종류">
        <SegmentedControl defaultValue="out">{kinds}</SegmentedControl>
      </Field>
      <Field label="분류" description="나중에 바꿀 수 있어요.">
        <SegmentedControl variant="chips" defaultValue="food" required>
          {categories}
        </SegmentedControl>
      </Field>
    </>
  ),
};

export const WithError: Story = {
  render: () => (
    <>
      <Field label="종류" error="지금은 수입만 적을 수 있어요.">
        <SegmentedControl defaultValue="out">{kinds}</SegmentedControl>
      </Field>
      <Field label="분류" error="수입에는 식비를 쓸 수 없어요.">
        <SegmentedControl variant="chips" defaultValue="food">
          {categories}
        </SegmentedControl>
      </Field>
    </>
  ),
};

export const ReadOnly: Story = { args: { readOnly: true } };

export const Disabled: Story = { args: { disabled: true } };

export const OneItemDisabled: Story = {
  args: {
    children: (
      <>
        {kinds}
        <SegmentedControlItem value="move" disabled>
          이체
        </SegmentedControlItem>
      </>
    ),
  },
};

export const LongText: Story = {
  args: {
    defaultValue: "a",
    children: (
      <>
        <SegmentedControlItem value="a">이번 달에 쓴 돈만 보기</SegmentedControlItem>
        <SegmentedControlItem value="b">지난달과 견주어 보기</SegmentedControlItem>
      </>
    ),
  },
};

/** Send it with 지출 chosen, and choose again. */
export const CheckedWhenSent: Story = {
  render: () => (
    <form
      style={{ display: "grid", gap: 20 }}
      onSubmit={(event) => {
        event.preventDefault();
      }}
    >
      <Field label="종류">
        <SegmentedControl
          name="kind"
          defaultValue="out"
          validate={(value) => (value === "out" ? "지금은 수입만 적을 수 있어요." : undefined)}
        >
          {kinds}
        </SegmentedControl>
      </Field>
      <Button type="submit">저장</Button>
    </form>
  ),
};
