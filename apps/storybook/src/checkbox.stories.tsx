import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  Checkbox,
  CheckboxGroup,
  Field,
  koMessages,
  MessagesProvider,
} from "@tidebase-ui/react";
import { useState } from "react";

const meta = {
  title: "Checkbox",
  component: Checkbox,
  argTypes: {
    indeterminate: { control: "boolean" },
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
    <Field label="매달 되풀이하기" description="다음 달부터 같은 날에 저장돼요.">
      <Checkbox {...args} />
    </Field>
  ),
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

const week = Object.entries({ fri: "금요일", sat: "토요일", sun: "일요일" });
const Week = () =>
  week.map(([value, label]) => (
    <Field key={value} label={label}>
      <Checkbox value={value} />
    </Field>
  ));

export const Playground: Story = {};

export const On: Story = { args: { defaultChecked: true } };

export const Mixed: Story = { args: { indeterminate: true } };

export const Required: Story = { args: { required: true } };

export const WithError: Story = {
  render: () => (
    <>
      <Field label="약관에 동의" error="동의해야 저장할 수 있어요.">
        <Checkbox />
      </Field>
      <Field label="매달 되풀이하기" error="지금은 켤 수 없어요.">
        <Checkbox defaultChecked />
      </Field>
    </>
  ),
};

export const ReadOnly: Story = {
  render: () => (
    <>
      <Field label="꺼짐">
        <Checkbox readOnly />
      </Field>
      <Field label="켜짐">
        <Checkbox readOnly defaultChecked />
      </Field>
      <Field label="일부">
        <Checkbox readOnly indeterminate />
      </Field>
    </>
  ),
};

export const Disabled: Story = {
  render: () => (
    <>
      <Field label="꺼짐">
        <Checkbox disabled />
      </Field>
      <Field label="켜짐">
        <Checkbox disabled defaultChecked />
      </Field>
      <Field label="일부">
        <Checkbox disabled indeterminate />
      </Field>
    </>
  ),
};

/** Without a label that shows. */
export const Alone: Story = { render: () => <Checkbox aria-label="고르기" /> };

/** Send it without any, and then with one. */
export const Group: Story = {
  render: function Render() {
    const [saved, setSaved] = useState<string>();
    return (
      <form
        style={{ display: "grid", gap: 20 }}
        onSubmit={(event) => {
          event.preventDefault();
          setSaved(new FormData(event.currentTarget).getAll("days").join(", "));
        }}
      >
        <Field label="쉬는 날" description="여러 개를 골라도 돼요.">
          <CheckboxGroup
            name="days"
            required
            errorMessages={{ valueMissing: "하나 이상 골라 주세요." }}
          >
            <Week />
          </CheckboxGroup>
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

export const GroupStates: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 20 }}>
      <Field label="오류" error="일요일은 이미 쉬는 날이에요.">
        <CheckboxGroup defaultValue={["sun"]}>
          <Week />
        </CheckboxGroup>
      </Field>
      <Field label="읽기 전용">
        <CheckboxGroup readOnly defaultValue={["sun"]}>
          <Week />
        </CheckboxGroup>
      </Field>
      <Field label="비활성">
        <CheckboxGroup disabled defaultValue={["sun"]}>
          <Week />
        </CheckboxGroup>
      </Field>
    </div>
  ),
};

/** The product works out the one for all of them. */
export const SelectAll: Story = {
  render: function Render() {
    const all = week.map(([value]) => value);
    const [value, setValue] = useState<string[]>(["fri"]);
    const isAll = value.length === all.length;
    return (
      <Field label="쉬는 날">
        <CheckboxGroup value={value} onValueChange={setValue}>
          <Field label="모두">
            <Checkbox
              checked={isAll}
              indeterminate={value.length > 0 && !isAll}
              onCheckedChange={(checked) => setValue(checked ? all : [])}
            />
          </Field>
          <Week />
        </CheckboxGroup>
      </Field>
    );
  },
};

export const LongText: Story = {
  render: () => (
    <Field
      label="소비 내역을 바탕으로 만든 추천을 받는 데 동의해요"
      description="설정에서 언제든 바꿀 수 있어요."
      error="동의해야 다음으로 넘어갈 수 있어요."
    >
      <Checkbox required />
    </Field>
  ),
};
