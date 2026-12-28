"use client";

import { Button } from "@tidebase-ui/react";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { useState } from "react";

export default function MenuBasic() {
  const [last, setLast] = useState("아직 없음");
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button variant="subtle" tone="neutral">
              내역 고치기
            </Button>
          }
        />
        <MenuContent>
          <MenuItem onSelect={() => setLast("고치기")}>고치기</MenuItem>
          <MenuItem onSelect={() => setLast("복사하기")}>복사하기</MenuItem>
          <MenuSeparator />
          <MenuItem onSelect={() => setLast("지우기")}>지우기</MenuItem>
        </MenuContent>
      </Menu>
      <output aria-label="고른 일">{last}</output>
    </>
  );
}
