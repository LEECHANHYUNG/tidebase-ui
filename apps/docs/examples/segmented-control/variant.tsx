import { Field, SegmentedControl, SegmentedControlItem } from "@tidebase-ui/react";
import { Bus, Shapes, ShoppingBasket, Soup, Ticket } from "lucide-react";

export default function Variant() {
  return (
    <div style={{ display: "grid", gap: 20, width: "100%", maxWidth: 288 }}>
      <Field label="segments">
        <SegmentedControl variant="segments" defaultValue="out">
          <SegmentedControlItem value="out">지출</SegmentedControlItem>
          <SegmentedControlItem value="in">수입</SegmentedControlItem>
        </SegmentedControl>
      </Field>
      <Field label="chips">
        <SegmentedControl variant="chips" defaultValue="food">
          <SegmentedControlItem value="food" startIcon={<Soup />}>
            식비
          </SegmentedControlItem>
          <SegmentedControlItem value="living" startIcon={<ShoppingBasket />}>
            생활
          </SegmentedControlItem>
          <SegmentedControlItem value="leisure" startIcon={<Ticket />}>
            여가
          </SegmentedControlItem>
          <SegmentedControlItem value="transport" startIcon={<Bus />}>
            교통
          </SegmentedControlItem>
          <SegmentedControlItem value="other" startIcon={<Shapes />}>
            기타
          </SegmentedControlItem>
        </SegmentedControl>
      </Field>
    </div>
  );
}
