"use client";

import { Button } from "@tidebase-ui/react";
import { useActionState } from "react";

/** Saves slowly, so there is time to press again. */
export function SaveForm() {
  const [count, save, pending] = useActionState(async (saved: number) => {
    await new Promise((done) => setTimeout(done, 1500));
    return saved + 1;
  }, 0);
  return (
    <form action={save} className="row">
      <input aria-label="가게" placeholder="가게" />
      <Button type="submit" pending={pending} pendingLabel="처리 중">
        저장
      </Button>
      <output aria-label="저장한 횟수">{count}번</output>
    </form>
  );
}
