"use client";

import { Button } from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { useState } from "react";

export default function Open() {
  const [isOpen, setOpen] = useState(false);
  const [last, setLast] = useState("아직 없음");
  return (
    <>
      <Menu
        open={isOpen}
        onOpenChange={(open, { reason }) => {
          setOpen(open);
          setLast(`${open ? "열림" : "닫힘"}: ${reason}`);
        }}
      >
        <MenuTrigger
          render={
            <Button variant="subtle" tone="neutral">
              내역 고치기
            </Button>
          }
        />
        <MenuContent>
          <MenuItem onSelect={() => {}}>고치기</MenuItem>
          <MenuItem onSelect={() => {}}>지우기</MenuItem>
        </MenuContent>
      </Menu>
      <output aria-label="마지막 이유">{last}</output>
    </>
  );
}
