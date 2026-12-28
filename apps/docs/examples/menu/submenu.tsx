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
import { useState } from "react";

export default function Submenu() {
  const [category, setCategory] = useState("식비");
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <Button variant="subtle" tone="neutral">
              새벽김밥
            </Button>
          }
        />
        <MenuContent>
          <MenuItem onSelect={() => {}}>고치기</MenuItem>
          <MenuSub>
            <MenuSubTrigger>분류 바꾸기</MenuSubTrigger>
            <MenuContent>
              {["식비", "교통", "여가"].map((name) => (
                <MenuItem key={name} onSelect={() => setCategory(name)}>
                  {name}
                </MenuItem>
              ))}
            </MenuContent>
          </MenuSub>
          <MenuItem onSelect={() => {}}>지우기</MenuItem>
        </MenuContent>
      </Menu>
      <output aria-label="분류">{category}</output>
    </>
  );
}
