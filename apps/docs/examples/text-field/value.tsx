"use client";

import { Field, TextField } from "@tidebase-ui/react";
import { useState } from "react";

export default function Value() {
  const [shop, setShop] = useState("");
  return (
    <Field label="가게" description={shop ? `${shop}에서 쓴 돈` : "어디에서 썼나요?"}>
      <TextField value={shop} onValueChange={setShop} />
    </Field>
  );
}
