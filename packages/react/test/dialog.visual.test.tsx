import { Button, Field, TextField } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@tidebase-ui/react/experimental";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { picture } from "./picture.tsx";

/** Opens it with the keyboard, so that the focus ring is in the picture. */
async function openDialog(trigger: string, focused: string) {
  (page.getByRole("button", { name: trigger }).element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  const dialog = document.querySelector("dialog") as HTMLElement;
  await expect.poll(() => dialog.matches(":modal")).toBe(true);
  // It fades in, and a picture from before that would be paler.
  await Promise.all(document.getAnimations().map((it) => it.finished));
  expect(getComputedStyle(dialog).opacity).toBe("1");
  expect(document.activeElement?.matches(focused)).toBe(true);
  expect(document.activeElement?.matches(":focus-visible")).toBe(true);
}

picture(
  "question",
  <Dialog role="alertdialog">
    <DialogTrigger render={<Button tone="danger">지우기 Delete</Button>} />
    <DialogContent>
      <DialogTitle>내역을 지울까요?</DialogTitle>
      <DialogDescription>
        모퉁이 식당 세 번째 골목 안쪽 지점의 내역이에요. It is gone for good.
      </DialogDescription>
      <DialogActions>
        <DialogClose render={<Button variant="subtle">취소</Button>} />
        <Button tone="danger">지우기</Button>
      </DialogActions>
    </DialogContent>
  </Dialog>,
  () => openDialog("지우기 Delete", "button"),
);

picture(
  "form",
  <Dialog>
    <DialogTrigger render={<Button>가게 더하기 Add</Button>} />
    <DialogContent>
      <DialogTitle>자주 가는 가게를 새로 더하기 New shop</DialogTitle>
      <DialogClose />
      <Field label="가게 Shop" style={{ marginBlockStart: 16 }}>
        <TextField defaultValue="모퉁이 식당" />
      </Field>
      <DialogActions>
        <Button>더하기 Add</Button>
      </DialogActions>
    </DialogContent>
  </Dialog>,
  () => openDialog("가게 더하기 Add", "input"),
);

picture(
  "taller than the screen",
  <Dialog>
    <DialogTrigger render={<Button variant="subtle">안내 Notice</Button>} />
    <DialogContent>
      <DialogTitle>안내 Notice</DialogTitle>
      <DialogClose />
      {Array.from({ length: 12 }, (_, index) => (
        <p key={index}>{index + 1}. 이번 달 내역은 다음 달 첫날까지 고칠 수 있어요.</p>
      ))}
      <DialogActions>
        <DialogClose render={<Button>확인 OK</Button>} />
      </DialogActions>
    </DialogContent>
  </Dialog>,
  () => openDialog("안내 Notice", "dialog"),
);
