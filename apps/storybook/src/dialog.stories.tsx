import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, Field, TextField } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  type DialogProps,
  DialogTitle,
  DialogTrigger,
} from "@tidebase-ui/react/experimental";
import { useState } from "react";

const trigger = (name: string, tone: "neutral" | "danger" = "neutral") => (
  <DialogTrigger
    render={
      <Button variant="subtle" tone={tone}>
        {name}
      </Button>
    }
  />
);
const cancel = <DialogClose render={<Button variant="subtle">취소</Button>} />;

const meta = {
  title: "Dialog (experimental)",
  component: Dialog,
  args: {
    children: (
      <>
        {trigger("예산 안내")}
        <DialogContent>
          <DialogTitle>예산은 매달 새로 시작해요</DialogTitle>
          <DialogClose />
          <DialogDescription>남은 돈은 다음 달로 넘어가지 않아요.</DialogDescription>
          <DialogActions>
            <DialogClose render={<Button>확인</Button>} />
          </DialogActions>
        </DialogContent>
      </>
    ),
  },
  argTypes: {
    role: { control: "inline-radio", options: ["dialog", "alertdialog"] },
    open: { control: false },
    defaultOpen: { control: false },
    initialFocus: { control: false },
    returnFocus: { control: false },
    children: { control: false },
  },
} satisfies Meta<typeof Dialog>;

export default meta;
/** `Omit` makes one type of the two that `open` and `defaultOpen` have. */
type Story = StoryObj<Omit<DialogProps, never>>;

export const Playground: Story = {};

/** The second one lies on top of the first. Closing both shows both themes. */
export const OpenAtFirst: Story = { args: { defaultOpen: true } };

export const DeleteQuestion: Story = {
  args: {
    role: "alertdialog",
    children: (
      <>
        {trigger("내역 지우기", "danger")}
        <DialogContent>
          <DialogTitle>새벽김밥 내역을 지울까요?</DialogTitle>
          <DialogDescription>지우면 되돌릴 수 없어요.</DialogDescription>
          <DialogActions>
            {cancel}
            <DialogClose render={<Button tone="danger">지우기</Button>} />
          </DialogActions>
        </DialogContent>
      </>
    ),
  },
};

export const WithAForm: Story = {
  args: {
    children: (
      <>
        {trigger("가게 더하기")}
        <DialogContent>
          <DialogTitle>가게 더하기</DialogTitle>
          <DialogClose />
          <form method="dialog" style={{ display: "grid", gap: 16, marginBlockStart: 16 }}>
            <Field label="가게">
              <TextField name="shop" />
            </Field>
            <Field label="메모">
              <TextField name="memo" />
            </Field>
            <DialogActions>
              <Button type="submit">더하기</Button>
            </DialogActions>
          </form>
        </DialogContent>
      </>
    ),
  },
};

/** Scrolls as a whole, and the buttons are at the end. */
export const LongText: Story = {
  args: {
    children: (
      <>
        {trigger("약관")}
        <DialogContent>
          <DialogTitle>모퉁이 식당 세 번째 골목 안쪽 지점의 포인트 약관</DialogTitle>
          <DialogClose />
          {Array.from({ length: 40 }, (_, index) => (
            <p key={index}>{`${index + 1}. 포인트는 받은 날부터 한 해 동안 쓸 수 있어요.`}</p>
          ))}
          <DialogActions>
            <DialogClose render={<Button>확인</Button>} />
          </DialogActions>
        </DialogContent>
      </>
    ),
  },
};

/** Long names go below each other. */
export const LongButtons: Story = {
  args: {
    children: (
      <>
        {trigger("나가기")}
        <DialogContent>
          <DialogTitle>적던 내용이 있어요</DialogTitle>
          <DialogActions>
            <DialogClose render={<Button variant="subtle">저장하지 않고 나가기</Button>} />
            <DialogClose render={<Button>저장하고 나서 나가기</Button>} />
          </DialogActions>
        </DialogContent>
      </>
    ),
  },
};

export const OneOnAnother: Story = {
  args: {
    children: (
      <>
        {trigger("내역 고치기")}
        <DialogContent>
          <DialogTitle>내역 고치기</DialogTitle>
          <DialogClose />
          <DialogDescription>새벽김밥에서 4,500원을 썼어요.</DialogDescription>
          <DialogActions>
            <Dialog role="alertdialog">
              {trigger("지우기", "danger")}
              <DialogContent>
                <DialogTitle>지울까요?</DialogTitle>
                <DialogDescription>지우면 되돌릴 수 없어요.</DialogDescription>
                <DialogActions>
                  {cancel}
                  <DialogClose render={<Button tone="danger">지우기</Button>} />
                </DialogActions>
              </DialogContent>
            </Dialog>
          </DialogActions>
        </DialogContent>
      </>
    ),
  },
};

/** The product keeps `open`, and shows why it changed. */
export const HeldByTheProduct: Story = {
  render: function Render() {
    const [isOpen, setOpen] = useState(false);
    const [last, setLast] = useState("아직 없음");
    return (
      <>
        <Dialog
          open={isOpen}
          onOpenChange={(open, { reason }) => {
            setOpen(open);
            setLast(`${open ? "열림" : "닫힘"}: ${reason}`);
          }}
        >
          {trigger("예산 안내")}
          <DialogContent>
            <DialogTitle>예산은 매달 새로 시작해요</DialogTitle>
            <DialogClose />
          </DialogContent>
        </Dialog>
        <output aria-label="마지막 이유">{last}</output>
      </>
    );
  },
};
