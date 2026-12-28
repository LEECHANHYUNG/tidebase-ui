"use client";

import { Button, Field, TextField } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@tidebase-ui/react/experimental";
import { type SubmitEvent, useState } from "react";

export default function DialogSave() {
  const [isOpen, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState("아직 없음");

  async function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const shop = String(new FormData(event.currentTarget).get("shop"));
    setPending(true);
    await new Promise((done) => setTimeout(done, 1500));
    setPending(false);
    setSaved(shop);
    setOpen(false);
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogTrigger render={<Button>가게 더하기</Button>} />
        <DialogContent>
          <DialogTitle>가게 더하기</DialogTitle>
          <DialogClose />
          <form onSubmit={save} style={{ marginBlockStart: 16 }}>
            <Field label="가게">
              <TextField
                name="shop"
                required
                errorMessages={{ valueMissing: "가게를 적어 주세요." }}
              />
            </Field>
            <DialogActions>
              <Button type="submit" pending={pending}>
                더하기
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>
      <output aria-label="더한 가게">{saved}</output>
    </>
  );
}
