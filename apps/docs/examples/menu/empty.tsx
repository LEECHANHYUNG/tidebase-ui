"use client";

import { Button } from "@tidebase-ui/react";
import {
  Menu,
  MenuContent,
  MenuEmpty,
  MenuItem,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { useState } from "react";

export default function Empty() {
  const [shops, setShops] = useState(["새벽김밥"]);
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button variant="subtle" tone="neutral">
            숨긴 가게
          </Button>
        }
      />
      <MenuContent>
        {shops.length === 0 && <MenuEmpty>숨긴 가게가 없어요.</MenuEmpty>}
        {shops.map((shop) => (
          <MenuItem key={shop} onSelect={() => setShops([])}>
            {shop} 다시 보기
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
