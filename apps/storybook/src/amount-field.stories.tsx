import type { Meta, StoryObj } from "@storybook/react-vite";
import { AmountField, Button, Field, koMessages, MessagesProvider } from "@tidebase-ui/react";
import { type ReactNode, useState } from "react";

const meta = {
  title: "AmountField",
  component: AmountField,
  args: { "aria-label": "금액", placeholder: "0" },
  argTypes: {
    currency: { control: "select", options: ["KRW", "USD", "JPY", "EUR", "TWD", "KWD", "CHF"] },
    currencyLabel: { control: "text" },
    min: { control: "number" },
    max: { control: "number" },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    required: { control: "boolean" },
    placeholder: { control: "text" },
  },
  decorators: [
    (Story) => (
      <MessagesProvider messages={koMessages}>
        <Column>
          <Story />
        </Column>
      </MessagesProvider>
    ),
  ],
} satisfies Meta<typeof AmountField>;

export default meta;
type Story = StoryObj<typeof meta>;

const Column = ({ width = 326, children }: { width?: number; children: ReactNode }) => (
  <div style={{ display: "grid", gap: 20, width, maxWidth: "100%" }}>{children}</div>
);

export const Playground: Story = {};

export const Filled: Story = { args: { defaultValue: 18500 } };

export const Currencies: Story = {
  render: () => (
    <>
      {["KRW", "USD", "JPY", "EUR", "TWD", "KWD", "CHF"].map((currency) => (
        <Field key={currency} label={currency}>
          <AmountField currency={currency} defaultValue={1234.5} />
        </Field>
      ))}
      <Field label="USD, 달러">
        <AmountField currency="USD" currencyLabel="달러" defaultValue={12.5} />
      </Field>
    </>
  ),
};

/** Without `koMessages`, the won shows as a sign instead of a Korean word. */
export const English: Story = {
  render: () => (
    <MessagesProvider messages={{ ...koMessages, required: "Required", won: "₩" }}>
      <Field label="Amount">
        <AmountField required defaultValue={18500} />
      </Field>
    </MessagesProvider>
  ),
};

export const ReadOnly: Story = { args: { readOnly: true, defaultValue: 18500 } };

export const Disabled: Story = { args: { disabled: true, defaultValue: 18500 } };

export const Invalid: Story = {
  render: () => (
    <Field label="금액" error="50,000원까지 적을 수 있어요.">
      <AmountField required defaultValue={185000} />
    </Field>
  ),
};

/** As wide as a card on a screen of 320px leaves it. */
export const SmallScreen: Story = {
  render: () => (
    <Column width={248}>
      <Field label="금액">
        <AmountField defaultValue={12345678} />
      </Field>
    </Column>
  ),
};

/** Send it empty, with 500 and with 60,000. The last line is what the form has sent. */
export const Limits: Story = {
  render: function Render() {
    const [sent, setSent] = useState("");
    return (
      <form
        style={{ display: "grid", gap: 20 }}
        onSubmit={(event) => {
          event.preventDefault();
          setSent(String(new FormData(event.currentTarget).get("amount")));
        }}
      >
        <Field label="금액" description="1,000원에서 50,000원까지">
          <AmountField
            name="amount"
            required
            min={1000}
            max={50000}
            errorMessages={{
              valueMissing: "금액을 적어 주세요.",
              rangeUnderflow: "1,000원부터 적을 수 있어요.",
              rangeOverflow: "50,000원까지 적을 수 있어요.",
            }}
          />
        </Field>
        <Button type="submit">저장</Button>
        <output>{sent || "아직 보내지 않음"}</output>
      </form>
    );
  },
};
