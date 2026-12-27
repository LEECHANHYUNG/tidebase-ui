import { FilterChips, FilterChipsItem } from "@tidebase-ui/react";
import { Bus, Soup } from "lucide-react";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TAB } from "./keys.ts";
import { picture } from "./picture.tsx";

const items = (
  <>
    <FilterChipsItem value="food" startIcon={<Soup />}>
      식비 Food
    </FilterChipsItem>
    <FilterChipsItem value="bus" startIcon={<Bus />}>
      교통 Bus
    </FilterChipsItem>
    <FilterChipsItem value="fun">여가</FilterChipsItem>
    <FilterChipsItem value="life">생활</FilterChipsItem>
    <FilterChipsItem value="more" disabled>
      기타
    </FilterChipsItem>
  </>
);

picture(
  "looks",
  <div style={{ display: "grid", gap: 20, width: 288 }}>
    <FilterChips aria-label="Some" defaultValue={["food", "fun", "more"]}>
      {items}
    </FilterChips>
    <FilterChips aria-label="Disabled" defaultValue={["food", "fun"]} disabled>
      {items}
    </FilterChips>
  </div>,
);

picture(
  "focus",
  <FilterChips aria-label="Some" defaultValue={["food"]}>
    {items}
  </FilterChips>,
  async () => {
    await userEvent.keyboard(`${TAB}${TAB}`);
    const chip = page.getByRole("button", { name: "교통 Bus" });
    await expect.element(chip).toHaveFocus();
    expect(chip.element().matches(":focus-visible")).toBe(true);
  },
);
