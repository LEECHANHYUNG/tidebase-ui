import { Field, SegmentedControl, SegmentedControlItem } from "@tidebase-ui/react";
import { ArrowDownToLine } from "lucide-react";

export default function Basic() {
  return (
    <div style={{ width: "100%", maxWidth: 360 }}>
      <Field label="종류">
        <SegmentedControl name="kind" defaultValue="out">
          <SegmentedControlItem value="out">지출</SegmentedControlItem>
          <SegmentedControlItem value="in" startIcon={<ArrowDownToLine />}>
            수입
          </SegmentedControlItem>
        </SegmentedControl>
      </Field>
    </div>
  );
}
