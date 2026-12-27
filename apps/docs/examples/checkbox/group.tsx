"use client";

import { Button, Checkbox, CheckboxGroup, Field } from "@tidebase-ui/react";
import { useState } from "react";

const categories = { food: "식비", bus: "교통", fun: "여가" };

export default function Group() {
  const [saved, setSaved] = useState("");
  return (
    <form
      style={{ display: "grid", gap: 20, width: "100%", maxWidth: 360 }}
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(new FormData(event.currentTarget).getAll("category").join(", "));
      }}
    >
      <Field label="알림을 받을 분류">
        <CheckboxGroup
          name="category"
          required
          defaultValue={["food"]}
          errorMessages={{ valueMissing: "하나 이상 골라 주세요." }}
        >
          {Object.entries(categories).map(([value, label]) => (
            <Field key={value} label={label}>
              <Checkbox value={value} />
            </Field>
          ))}
        </CheckboxGroup>
      </Field>
      <Button type="submit">저장</Button>
      <output>{saved && `${saved} 저장함`}</output>
    </form>
  );
}
