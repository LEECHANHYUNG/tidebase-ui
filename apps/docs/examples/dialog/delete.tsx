"use client";

import { Button } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@tidebase-ui/react/experimental";
import { useState } from "react";

export default function DialogDelete() {
  const [last, setLast] = useState("새벽김밥 4,500원");
  return (
    <>
      <Dialog role="alertdialog">
        <DialogTrigger
          render={
            <Button variant="subtle" tone="danger">
              내역 지우기
            </Button>
          }
        />
        <DialogContent>
          <DialogTitle>새벽김밥 내역을 지울까요?</DialogTitle>
          <DialogDescription>지우면 되돌릴 수 없어요.</DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="subtle">취소</Button>} />
            <DialogClose
              render={<Button tone="danger">지우기</Button>}
              onClick={() => setLast("지웠어요")}
            />
          </DialogActions>
        </DialogContent>
      </Dialog>
      <output aria-label="내역">{last}</output>
    </>
  );
}
