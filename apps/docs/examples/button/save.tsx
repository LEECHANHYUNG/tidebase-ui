"use client";

import { Button } from "@tidebase-ui/react";
import { useState } from "react";

export default function Save() {
  const [pending, setPending] = useState(false);
  const [count, setCount] = useState(0);

  async function save() {
    setPending(true);
    await new Promise((done) => setTimeout(done, 1500));
    setCount(count + 1);
    setPending(false);
  }

  return (
    <>
      <Button pending={pending} onClick={save}>
        눌러서 저장
      </Button>
      <output aria-label="저장한 횟수">{count}번</output>
    </>
  );
}
