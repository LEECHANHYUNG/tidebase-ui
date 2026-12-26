"use client";

import { Checkbox, CheckboxGroup, Field } from "@tidebase-ui/react";
import { useState } from "react";

const shops = ["모퉁이 식당", "역 앞 빵집", "동네 서점"];

export default function All() {
  const [value, setValue] = useState<string[]>(["모퉁이 식당"]);
  const isAll = value.length === shops.length;
  return (
    <Field label="지울 내역">
      <CheckboxGroup value={value} onValueChange={setValue}>
        <Field label="모두">
          <Checkbox
            checked={isAll}
            indeterminate={value.length > 0 && !isAll}
            onCheckedChange={(checked) => setValue(checked ? shops : [])}
          />
        </Field>
        {shops.map((shop) => (
          <Field key={shop} label={shop}>
            <Checkbox value={shop} />
          </Field>
        ))}
      </CheckboxGroup>
    </Field>
  );
}
