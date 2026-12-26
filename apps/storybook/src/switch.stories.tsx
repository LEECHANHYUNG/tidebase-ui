import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Field, koMessages, MessagesProvider, Switch } from "@tidebase-ui/react";
import { useState } from "react";

const meta = {
  title: "Switch",
  component: Switch,
  argTypes: {
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    required: { control: "boolean" },
  },
  decorators: [
    (Story) => (
      <MessagesProvider messages={koMessages}>
        <div style={{ width: 326, maxWidth: "100%" }}>
          <Story />
        </div>
      </MessagesProvider>
    ),
  ],
  render: (args) => (
    <Field label="지출 알림" description="쓸 때마다 알려 드려요.">
      <Switch {...args} />
    </Field>
  ),
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const On: Story = { args: { defaultChecked: true } };

export const Required: Story = { args: { required: true } };

export const WithError: Story = {
  render: () => (
    <>
      <Field label="지출 알림" error="먼저 켜 주세요.">
        <Switch />
      </Field>
      <Field label="지출 알림" error="지금은 켤 수 없어요.">
        <Switch defaultChecked />
      </Field>
    </>
  ),
};

export const ReadOnly: Story = {
  render: () => (
    <>
      <Field label="꺼짐">
        <Switch readOnly />
      </Field>
      <Field label="켜짐">
        <Switch readOnly defaultChecked />
      </Field>
    </>
  ),
};

export const Disabled: Story = {
  render: () => (
    <>
      <Field label="꺼짐">
        <Switch disabled />
      </Field>
      <Field label="켜짐">
        <Switch disabled defaultChecked />
      </Field>
    </>
  ),
};

/** Without a label that shows. */
export const Alone: Story = { render: () => <Switch aria-label="지출 알림" /> };

/** Send it off, and then on. */
export const Validation: Story = {
  render: function Render() {
    const [saved, setSaved] = useState<string>();
    return (
      <form
        style={{ display: "grid", gap: 20 }}
        onSubmit={(event) => {
          event.preventDefault();
          setSaved(String(new FormData(event.currentTarget).get("alerts")));
        }}
      >
        <Field label="지출 알림">
          <Switch
            name="alerts"
            required
            errorMessages={{ valueMissing: "켜야 저장할 수 있어요." }}
          />
        </Field>
        <Button type="submit">저장</Button>
        <Button type="reset" variant="subtle">
          처음으로
        </Button>
        <output>{saved && `${saved} 저장함`}</output>
      </form>
    );
  },
};

export const LongText: Story = {
  render: () => (
    <Field
      label="이번 달 예산의 절반을 넘게 쓰면 바로 알려 주기"
      description="밤 열 시가 지나면 다음 날 아침에 알려 드려요."
    >
      <Switch defaultChecked />
    </Field>
  ),
};
