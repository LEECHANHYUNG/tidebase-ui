"use client";

import { Button } from "@tidebase-ui/react";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { useState } from "react";

export default function Choices() {
  const [showsIncome, setShowsIncome] = useState(true);
  const [order, setOrder] = useState("new");
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button variant="subtle" tone="neutral">
            보기 설정
          </Button>
        }
      />
      <MenuContent>
        <MenuGroup label="함께 보기">
          <MenuCheckboxItem checked={showsIncome} onCheckedChange={setShowsIncome}>
            수입
          </MenuCheckboxItem>
          <MenuCheckboxItem>이체</MenuCheckboxItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuRadioGroup label="순서" value={order} onValueChange={setOrder}>
          <MenuRadioItem value="new">최근 내역부터</MenuRadioItem>
          <MenuRadioItem value="amount">큰 금액부터</MenuRadioItem>
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
