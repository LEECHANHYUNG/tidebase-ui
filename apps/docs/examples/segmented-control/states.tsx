import { Field, SegmentedControl, SegmentedControlItem } from "@tidebase-ui/react";

const items = (
  <>
    <SegmentedControlItem value="out">지출</SegmentedControlItem>
    <SegmentedControlItem value="in">수입</SegmentedControlItem>
    <SegmentedControlItem value="move" disabled>
      이체
    </SegmentedControlItem>
  </>
);

export default function States() {
  return (
    <div style={{ display: "grid", gap: 20, width: "100%", maxWidth: 360 }}>
      <Field label="항목 하나만 비활성">
        <SegmentedControl defaultValue="out">{items}</SegmentedControl>
      </Field>
      <Field label="읽기 전용">
        <SegmentedControl defaultValue="out" readOnly>
          {items}
        </SegmentedControl>
      </Field>
      <Field label="비활성">
        <SegmentedControl defaultValue="out" disabled>
          {items}
        </SegmentedControl>
      </Field>
    </div>
  );
}
