"use client";

import { Menu, MenuContent, MenuItem, MenuTrigger } from "../parts";

export const EditMenu = () => (
  <Menu>
    <MenuTrigger>고치기</MenuTrigger>
    <MenuContent>
      <MenuItem onSelect={() => {}}>이름 바꾸기</MenuItem>
      <MenuItem onSelect={() => {}}>지우기</MenuItem>
    </MenuContent>
  </Menu>
);
