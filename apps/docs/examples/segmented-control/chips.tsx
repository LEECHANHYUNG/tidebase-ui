import { Field, SegmentedControl, SegmentedControlItem } from "@tidebase-ui/react";
import { Bus, Shapes, ShoppingBasket, Soup, Ticket } from "lucide-react";

export default function Chips() {
  return (
    <div style={{ width: "100%", maxWidth: 288 }}>
      <Field label="분류">
        <SegmentedControl name="category" variant="chips" defaultValue="food">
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
