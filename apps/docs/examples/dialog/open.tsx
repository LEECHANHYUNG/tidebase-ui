"use client";

import { Button } from "@tidebase-ui/react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@tidebase-ui/react/experimental";
import { useState } from "react";

export default function DialogOpen() {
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
        <DialogTrigger
          render={
            <Button variant="subtle" tone="neutral">
              예산 안내
            </Button>
          }
        />
        <DialogContent>
          <DialogTitle>예산은 매달 새로 시작해요</DialogTitle>
          <DialogClose />
          <DialogDescription>닫기 버튼, 바깥, Esc로 닫아 보세요.</DialogDescription>
        </DialogContent>
      </Dialog>
      <output aria-label="마지막 이유">{last}</output>
    </>
  );
}
