"use client";

import { IconButton } from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { Ellipsis } from "lucide-react";

export default function MenuIconButton() {
  return (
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
        <MenuItem onSelect={() => {}}>영수증 보기</MenuItem>
      </MenuContent>
    </Menu>
  );
}
