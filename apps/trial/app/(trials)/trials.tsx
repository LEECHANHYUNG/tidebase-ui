"use client";

import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { useState } from "react";

function TrialMenu({ name, items }: { name: string; items: string[] }) {
  const [last, setLast] = useState("없음");
  return (
    <>
      <Menu>
        <MenuTrigger>{name}</MenuTrigger>
        <MenuContent>
          {items.map((item) => (
            <MenuItem key={item} onSelect={() => setLast(item)}>
              {item}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
      <output aria-label={`${name} 결과`} hidden={last === "없음"}>
        {last}
      </output>
    </>
  );
}

export function EdgeTrial() {
  return (
    <section>
      <h2>화면 끝</h2>
      <p>오른쪽 끝 버튼과 오른쪽 아래 모서리 버튼을 누릅니다.</p>
      <div className="end">
        <TrialMenu
          name="오른쪽 끝"
          items={["이번 달 내역 보기", "지난달 내역 보기", "올해 내역 보기"]}
        />
      </div>
      <div className="corner">
        <TrialMenu
          name="모서리"
          items={["지출 추가하기", "수입 추가하기", "예산 고치기", "분류 고치기"]}
        />
      </div>
    </section>
  );
}

export function ScrollTrial() {
  return (
    <section>
      <h2>스크롤 영역 안</h2>
      <p>메뉴를 연 채 상자 안과 페이지를 스크롤합니다.</p>
      <div className="scroll-area">
        <p>위쪽 여백</p>
        <TrialMenu name="상자 안" items={["고치기", "복사하기", "지우기"]} />
        <div className="space">아래쪽 여백</div>
        <p>상자의 끝</p>
      </div>
    </section>
  );
}

export function KeyboardTrial() {
  return (
    <section>
      <h2>입력창 옆</h2>
      <p>입력창을 눌러 키보드를 올린 뒤, 그대로 단위 버튼을 누릅니다.</p>
      <div className="row">
        <input aria-label="금액" inputMode="text" placeholder="금액" />
        <TrialMenu name="단위" items={["원", "달러", "엔", "유로"]} />
      </div>
    </section>
  );
}
