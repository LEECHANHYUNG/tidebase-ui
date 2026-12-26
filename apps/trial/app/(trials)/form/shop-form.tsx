"use client";

import { Button, Field, Textarea, TextField } from "@tidebase-ui/react";
import { Search, Store } from "lucide-react";
import { useActionState, useState } from "react";
import { save } from "./save";

/** A form that a server action saves. */
export function ShopForm() {
  const [answer, action, pending] = useActionState(save, { count: 0, shop: "", memo: "" });
  return (
    <form action={action} className="form">
      <Field label="가게" description="영수증에 적힌 이름" error={answer.error}>
        <TextField
          name="shop"
          required
          startIcon={<Store />}
          defaultValue={answer.shop}
          errorMessages={{ valueMissing: "가게를 적어 주세요." }}
          validate={(value) => (value === "금지" ? "쓸 수 없는 이름이에요." : undefined)}
        />
      </Field>
      <Field label="메모">
        <Textarea name="memo" defaultValue={answer.memo} />
      </Field>
      <div className="row">
        <Button type="submit" pending={pending}>
          저장
        </Button>
        <Button type="reset" variant="subtle">
          처음으로
        </Button>
      </div>
      <output aria-label="받은 답">{answer.count}번</output>
    </form>
  );
}

/** What a product does with Enter by itself, without a form. */
export function SearchTrial() {
  const [value, setValue] = useState("");
  const [found, setFound] = useState<string[]>([]);
  return (
    <>
      <TextField
        type="search"
        aria-label="내역 찾기"
        placeholder="내역 찾기"
        startIcon={<Search />}
        value={value}
        onValueChange={setValue}
        onKeyDown={(event) => {
          if (event.key === "Enter") setFound([...found, value]);
        }}
      />
      <output aria-label="찾은 말">{found.join(", ") || "없음"}</output>
    </>
  );
}
