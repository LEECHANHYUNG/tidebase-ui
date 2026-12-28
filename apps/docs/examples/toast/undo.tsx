"use client";

import { Button } from "@tidebase-ui/react";
import { showToast } from "@tidebase-ui/react/experimental";
import { useState } from "react";

export default function Undo() {
  const [count, setCount] = useState(12);

  function remove() {
    setCount((count) => count - 1);
    showToast({
      title: "내역을 지웠어요",
      description: "모퉁이 식당 8,500원",
      action: { label: "되돌리기", onSelect: () => setCount((count) => count + 1) },
    });
  }

  return (
    <>
      <span>내역 {count}개</span>
      <Button tone="danger" variant="subtle" disabled={count === 0} onClick={remove}>
        하나 지우기
      </Button>
    </>
  );
}
