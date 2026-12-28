"use client";

import { Button, Field, IconButton, TextField } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Ellipsis } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { type Answer, addShop, deleteEntry } from "./save";

/** One dialog for all rows. It stays open until the server has answered. */
export function Entries() {
  const [names, setNames] = useState(["월세", "점심", "버스"]);
  const [asked, ask] = useState("");
  const [isOpen, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      const answer = await deleteEntry(asked);
      setError(answer.error);
      if (answer.error) return;
      setNames((all) => all.filter((it) => it !== asked));
      setOpen(false);
    });

  return (
    <>
      <ul>
        {names.map((name) => (
          <li key={name} className="row">
            {name}
            <Menu>
              <MenuTrigger
                render={
                  <IconButton label={`${name} 더 보기`} variant="subtle" tone="neutral">
                    <Ellipsis />
                  </IconButton>
                }
              />
              <MenuContent>
                <MenuItem onSelect={() => {}}>고치기</MenuItem>
                <MenuItem
                  onSelect={() => {
                    ask(name);
                    setError(undefined);
                    setOpen(true);
                  }}
                >
                  지우기
                </MenuItem>
              </MenuContent>
            </Menu>
          </li>
        ))}
      </ul>
      <Dialog role="alertdialog" open={isOpen} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>{asked} 내역을 지울까요?</DialogTitle>
          <DialogDescription>지우면 되돌릴 수 없어요.</DialogDescription>
          <p role="alert">{error}</p>
          <DialogActions>
            <DialogClose render={<Button variant="subtle">취소</Button>} />
            <Button tone="danger" pending={isPending} onClick={remove}>
              지우기
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Closes when the shop was saved, and stays when the server says no. */
export function ShopDialog() {
  const [isOpen, setOpen] = useState(false);
  const [answer, send, isPending] = useActionState(
    async (before: Answer, data: FormData) => {
      const next = await addShop(before, data);
      if (!next.error) setOpen(false);
      return next;
    },
    { count: 0, shop: "" },
  );
  return (
    <>
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogTrigger render={<Button>가게 더하기</Button>} />
        <DialogContent>
          <DialogTitle>가게 더하기</DialogTitle>
          <DialogClose />
          <form action={send} className="form">
            <Field label="가게" error={answer.error}>
              <TextField
                name="shop"
                required
                errorMessages={{ valueMissing: "가게를 적어 주세요." }}
                defaultValue={answer.error ? answer.shop : ""}
              />
            </Field>
            <Field label="메모">
              <TextField name="memo" />
            </Field>
            <DialogActions>
              <Button type="submit" pending={isPending}>
                더하기
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>
      <p>
        <output aria-label="더한 가게">{answer.error ? "" : answer.shop}</output>
      </p>
    </>
  );
}
