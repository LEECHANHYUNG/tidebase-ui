import type { Meta, StoryObj } from "@storybook/react-vite";
import { Field, TextField } from "@tidebase-ui/react";
import { Search, Store } from "lucide-react";
import { useState } from "react";

const types = [
  "text",
  "email",
  "url",
  "tel",
  "password",
  "search",
  "number",
  "date",
  "month",
  "week",
  "time",
  "datetime-local",
] as const;

const meta = {
  title: "TextField",
  component: TextField,
  args: { "aria-label": "가게", placeholder: "가게 이름" },
  argTypes: {
    type: { control: "select", options: types },
    startIcon: { control: false },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    required: { control: "boolean" },
    placeholder: { control: "text" },
  },
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Filled: Story = { args: { defaultValue: "모퉁이 식당" } };

export const StartIcon: Story = {
  render: () => (
    <>
      <TextField aria-label="가게" startIcon={<Store />} defaultValue="모퉁이 식당" />
      <TextField aria-label="찾기" type="search" startIcon={<Search />} placeholder="내역 찾기" />
    </>
  ),
};

export const ReadOnly: Story = { args: { readOnly: true, defaultValue: "모퉁이 식당" } };

export const Disabled: Story = {
  render: () => (
    <>
      <TextField aria-label="가게" disabled defaultValue="모퉁이 식당" />
      <TextField aria-label="빈 가게" disabled placeholder="가게 이름" startIcon={<Store />} />
    </>
  ),
};

export const EveryType: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 20, width: 326, maxWidth: "100%" }}>
      {types.map((type) => (
        <Field key={type} label={type}>
          <TextField type={type} />
        </Field>
      ))}
    </div>
  ),
};

/** Type Korean, and look at the count: Enter in the middle of a character does not count. */
export const EnterWhileComposing: Story = {
  render: function Render() {
    const [value, setValue] = useState("");
    const [count, setCount] = useState(0);
    return (
      <Field label="가게" description={`Enter ${count}번`}>
        <TextField
          value={value}
          onValueChange={setValue}
          onKeyDown={(event) => {
            if (event.key === "Enter") setCount(count + 1);
          }}
        />
      </Field>
    );
  },
};
