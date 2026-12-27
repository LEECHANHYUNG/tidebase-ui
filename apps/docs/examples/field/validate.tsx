"use client";

import { Button, Field, TextField } from "@tidebase-ui/react";
import { useState } from "react";

export default function Validate() {
  const [saved, setSaved] = useState("");
  return (
    <form
      style={{ display: "grid", gap: 20, width: "100%", maxWidth: 360 }}
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(String(new FormData(event.currentTarget).get("nickname")));
      }}
    >
      <Field label="별명">
        <TextField
          name="nickname"
          required
          minLength={2}
          errorMessages={{
            valueMissing: "별명을 적어 주세요.",
            tooShort: "두 글자 이상 적어 주세요.",
          }}
          validate={(value) => (/\s/.test(value) ? "띄어쓰기는 쓸 수 없어요." : undefined)}
        />
      </Field>
      <Button type="submit">저장</Button>
      <output>{saved && `${saved} 저장함`}</output>
    </form>
  );
}
