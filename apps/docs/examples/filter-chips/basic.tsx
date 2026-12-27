import { FilterChips, FilterChipsItem } from "@tidebase-ui/react";
import { Bus, Soup } from "lucide-react";

export default function Basic() {
  return (
    <FilterChips aria-label="분류" defaultValue={["food"]}>
      <FilterChipsItem value="food" startIcon={<Soup />}>
        식비
      </FilterChipsItem>
      <FilterChipsItem value="transport" startIcon={<Bus />}>
        교통
      </FilterChipsItem>
      <FilterChipsItem value="living">생활</FilterChipsItem>
      <FilterChipsItem value="other" disabled>
        기타
      </FilterChipsItem>
    </FilterChips>
  );
}
