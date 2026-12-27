"use client";

import { Button, IconButton } from "@tidebase-ui/react";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuEmpty,
  MenuGroup,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Ellipsis } from "lucide-react";
import { type ReactElement, useState } from "react";

const more = (label: string) => (
  <IconButton label={label} variant="subtle" tone="neutral">
    <Ellipsis />
  </IconButton>
);

/** A menu with a submenu, and what was chosen in either of them last. */
function MenuWithSubmenu({ name, trigger }: { name: string; trigger: ReactElement }) {
  const [last, setLast] = useState("없음");
  return (
    <>
      <Menu>
        <MenuTrigger render={trigger} />
        <MenuContent>
          <MenuItem onSelect={() => setLast("고치기")}>고치기</MenuItem>
          <MenuSub>
            <MenuSubTrigger>분류 바꾸기</MenuSubTrigger>
            <MenuContent>
              {["식비", "교통", "모퉁이 식당 세 번째 골목 안쪽 지점의 단골 모임"].map((item) => (
                <MenuItem key={item} onSelect={() => setLast(item)}>
                  {item}
                </MenuItem>
              ))}
            </MenuContent>
          </MenuSub>
          <MenuItem disabled onSelect={() => setLast("합치기")}>
            합치기
          </MenuItem>
        </MenuContent>
      </Menu>
      <output aria-label={`${name} 결과`} hidden={last === "없음"}>
        {last}
      </output>
    </>
  );
}

export const EntryMenu = () => <MenuWithSubmenu name="내역" trigger={more("내역")} />;

export const CornerMenu = () => (
  <div className="corner">
    <MenuWithSubmenu name="모서리" trigger={more("모서리")} />
  </div>
);

export const FieldMenu = () => (
  <div className="row">
    <input aria-label="메모" placeholder="메모" />
    <MenuWithSubmenu name="메모 메뉴" trigger={more("메모 메뉴")} />
  </div>
);

export function ViewMenu() {
  const [showsIncome, setShowsIncome] = useState(true);
  const [order, setOrder] = useState("최근");
  return (
    <>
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
            <MenuRadioItem value="최근">최근 내역부터</MenuRadioItem>
            <MenuRadioItem value="금액">큰 금액부터</MenuRadioItem>
          </MenuRadioGroup>
        </MenuContent>
      </Menu>{" "}
      <output aria-label="보기 결과">
        {showsIncome ? "수입 켬" : "수입 끔"}, {order}
      </output>
    </>
  );
}

export const HiddenShopsMenu = () => (
  <Menu>
    <MenuTrigger
      render={
        <Button variant="subtle" tone="neutral">
          숨긴 가게
        </Button>
      }
    />
    <MenuContent>
      <MenuEmpty>숨긴 가게가 없어요.</MenuEmpty>
    </MenuContent>
  </Menu>
);
