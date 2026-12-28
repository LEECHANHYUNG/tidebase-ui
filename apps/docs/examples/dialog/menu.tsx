"use client";

import { Button, IconButton } from "@tidebase-ui/react";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Ellipsis } from "lucide-react";
import { useState } from "react";

export default function DialogMenu() {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <IconButton label="새벽김밥 더 보기" variant="subtle" tone="neutral">
              <Ellipsis />
            </IconButton>
          }
        />
        <MenuContent>
          <MenuItem onSelect={() => {}}>고치기</MenuItem>
          <MenuItem onSelect={() => setOpen(true)}>지우기</MenuItem>
        </MenuContent>
      </Menu>
      <Dialog role="alertdialog" open={isOpen} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>새벽김밥 내역을 지울까요?</DialogTitle>
          <DialogDescription>지우면 되돌릴 수 없어요.</DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="subtle">취소</Button>} />
            <DialogClose render={<Button tone="danger">지우기</Button>} />
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}
