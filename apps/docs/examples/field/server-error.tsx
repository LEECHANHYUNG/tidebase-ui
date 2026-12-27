"use client";

import { Button, Field, TextField } from "@tidebase-ui/react";
import { useActionState } from "react";

interface Answer {
  shop: string;
  error?: string;
}

/** Stands in for a server action. It gives back what was typed, next to the error. */
async function save(_before: Answer, data: FormData): Promise<Answer> {
  const shop = String(data.get("shop"));
  await new Promise((done) => setTimeout(done, 1000));
  return shop === "모퉁이 식당" ? { shop } : { shop, error: "없는 가게예요." };
}

export default function ServerError() {
  const [answer, action, pending] = useActionState(save, { shop: "" });
  return (
    <form action={action} style={{ display: "grid", gap: 20, width: "100%", maxWidth: 360 }}>
      <Field label="가게" description="모퉁이 식당만 저장돼요." error={answer.error}>
        <TextField name="shop" defaultValue={answer.shop} />
      </Field>
      <Button type="submit" pending={pending}>
        저장
      </Button>
    </form>
  );
}
