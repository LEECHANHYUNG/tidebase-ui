"use client";

import { Button } from "@tidebase-ui/react";
import { showToast } from "@tidebase-ui/react/experimental";
import { useState } from "react";

export default function Undo() {
  const [isThere, setIsThere] = useState(true);

  function remove() {
    setIsThere(false);
    showToast({
      title: "내역을 지웠어요",
      description: "모퉁이 식당 8,500원",
      action: { label: "되돌리기", onSelect: () => setIsThere(true) },
    });
  }

  return (
    <>
      <span>{isThere ? "모퉁이 식당 8,500원" : "내역이 없어요"}</span>
      <Button tone="danger" variant="subtle" disabled={!isThere} onClick={remove}>
        지우기
      </Button>
    </>
  );
}
