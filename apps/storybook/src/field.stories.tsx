import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Button,
  Field,
  koMessages,
  MessagesProvider,
  Textarea,
  TextField,
} from "@tidebase-ui/react";
import { Store } from "lucide-react";
import { type ReactNode, useState } from "react";

const meta = {
  title: "Field",
  component: Field,
  args: { label: "가게", description: "영수증에 적힌 이름", children: <TextField name="shop" /> },
  argTypes: {
    label: { control: "text" },
    description: { control: "text" },
    error: { control: "text" },
    requiredLabel: { control: "text" },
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
} satisfies Meta<typeof Field>;

export default meta;
type Story = StoryObj<typeof meta>;

/** What the design puts fields on. */
const Card = ({ children }: { children: ReactNode }) => (
  <div
    style={{
      display: "grid",
      gap: 20,
      width: 358,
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

export const Playground: Story = {};

export const Required: Story = {
  render: () => (
    <>
      <Field label="가게">
        <TextField required />
      </Field>
      <Field label="메모">
        <Textarea required />
      </Field>
    </>
  ),
};

export const WithError: Story = {
  render: () => (
    <>
      <Field label="가게" error="없는 가게예요. 이름을 다시 확인해 주세요.">
        <TextField defaultValue="모퉁이 식당" />
      </Field>
      <Field label="가게" description="영수증에 적힌 이름" error="없는 가게예요.">
        <TextField startIcon={<Store />} required defaultValue="모퉁이 식당" />
      </Field>
      <Field label="메모" error="100자까지 적을 수 있어요.">
        <Textarea defaultValue="친구와 점심" />
      </Field>
    </>
  ),
};

export const Disabled: Story = {
  render: () => (
    <>
      <Field label="가게">
        <TextField disabled startIcon={<Store />} defaultValue="모퉁이 식당" />
      </Field>
      <fieldset disabled style={{ display: "contents" }}>
        <Field label="메모" description="fieldset이 끈 입력창">
          <Textarea required defaultValue="친구와 점심" />
        </Field>
      </fieldset>
    </>
  ),
};

/** Send it empty, with `없는 곳`, and with anything else. */
export const Validation: Story = {
  render: function Render() {
    const [saved, setSaved] = useState<string>();
    return (
      <form
        style={{ display: "contents" }}
        onSubmit={(event) => {
          event.preventDefault();
          setSaved(String(new FormData(event.currentTarget).get("shop")));
        }}
      >
        <Field label="가게">
          <TextField
            name="shop"
            required
            errorMessages={{ valueMissing: "가게를 적어 주세요." }}
            validate={(value) => (value === "없는 곳" ? "없는 가게예요." : undefined)}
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
      label="이번 달에 가장 자주 간 가게의 이름과 지점"
      description="영수증에 적힌 이름을 그대로 적으면 나중에 찾기 쉬워요. 지점까지 적어 주세요."
      error="같은 이름의 가게가 두 곳 있어요. 지점 이름까지 적으면 어느 곳인지 알 수 있어요."
    >
      <TextField required defaultValue="모퉁이 식당 세 번째 골목 안쪽 지점 이 층 창가" />
    </Field>
  ),
};
