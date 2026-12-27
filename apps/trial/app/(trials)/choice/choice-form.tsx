"use client";

import {
  Button,
  Field,
  FilterChips,
  FilterChipsItem,
  SegmentedControl,
  SegmentedControlItem,
} from "@tidebase-ui/react";
import { Bus, Shapes, ShoppingBasket, Soup, Ticket } from "lucide-react";
import { useActionState, useState } from "react";
import { save } from "./save";

const categories = [
  { value: "food", name: "식비", icon: <Soup /> },
  { value: "living", name: "생활", icon: <ShoppingBasket /> },
  { value: "leisure", name: "여가", icon: <Ticket /> },
  { value: "transport", name: "교통", icon: <Bus /> },
  { value: "other", name: "기타", icon: <Shapes /> },
];

/** A form that a server action saves. */
export function ChoiceForm() {
  const [answer, action, pending] = useActionState(save, {
    count: 0,
    kind: "out",
    category: "food",
  });
  return (
    <form action={action} className="form">
      <Field label="종류">
        <SegmentedControl name="kind" defaultValue={answer.kind}>
          <SegmentedControlItem value="out">지출</SegmentedControlItem>
          <SegmentedControlItem value="in">수입</SegmentedControlItem>
        </SegmentedControl>
      </Field>
      <Field label="분류" error={answer.error}>
        <SegmentedControl
          name="category"
          variant="chips"
          required
          defaultValue={answer.category}
          validate={(value) => (value === "other" ? "더 알맞은 분류를 골라 주세요." : undefined)}
        >
          {categories.map(({ value, name, icon }) => (
            <SegmentedControlItem key={value} value={value} startIcon={icon}>
              {name}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </Field>
      <div className="row">
        <Button type="submit" pending={pending}>
          저장
        </Button>
        <Button type="reset" variant="subtle">
          처음으로
        </Button>
      </div>
      <output aria-label="받은 답">{`${answer.count}번 ${answer.kind} ${answer.category}`}</output>
    </form>
  );
}

export function FilterTrial() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <>
      <FilterChips aria-label="볼 분류" value={value} onValueChange={setValue}>
        {categories.map(({ value, name }) => (
          <FilterChipsItem key={value} value={value}>
            {name}
          </FilterChipsItem>
        ))}
      </FilterChips>
      <output aria-label="켠 분류">{value.join(", ") || "없음"}</output>
    </>
  );
}
