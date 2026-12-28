"use client";

import { Button } from "@tidebase-ui/react";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";

export default function MenuDisabled() {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button variant="subtle" tone="neutral">
            지난달 내역
          </Button>
        }
      />
      <MenuContent>
        <MenuItem onSelect={() => {}}>영수증 보기</MenuItem>
        <MenuItem disabled onSelect={() => {}}>
          고치기 (마감한 달)
        </MenuItem>
        <MenuSub>
          <MenuSubTrigger disabled>분류 바꾸기</MenuSubTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>식비</MenuItem>
          </MenuContent>
        </MenuSub>
      </MenuContent>
    </Menu>
  );
}
