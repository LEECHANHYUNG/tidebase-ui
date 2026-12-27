"use client";

import { Button, FilterChips, FilterChipsItem } from "@tidebase-ui/react";
import { useState } from "react";

const entries = [
  { shop: "새벽김밥", category: "식비" },
  { shop: "모퉁이책방", category: "여가" },
  { shop: "심야 택시", category: "교통" },
];

export default function Value() {
  const [chosen, setChosen] = useState<string[]>([]);
  // Nothing chosen means that nothing is left out.
  const shown = entries.filter(({ category }) => !chosen.length || chosen.includes(category));
  return (
    <div style={{ display: "grid", gap: 20, justifyItems: "start" }}>
      <FilterChips aria-label="분류" value={chosen} onValueChange={setChosen}>
        {entries.map(({ category }) => (
          <FilterChipsItem key={category} value={category}>
            {category}
          </FilterChipsItem>
        ))}
      </FilterChips>
      <output>{shown.map(({ shop }) => shop).join(", ")}</output>
      <Button variant="subtle" size="small" onClick={() => setChosen([])}>
        모두 보기
      </Button>
    </div>
  );
}
