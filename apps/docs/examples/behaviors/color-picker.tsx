"use client";

import { createRovingFocus, createSelection } from "@tidebase-ui/react/experimental/behaviors";
import { createReactParts } from "@tidebase-ui/react/experimental/behaviors/react";

const picker = createReactParts("ColorPicker", (_id, value: string) =>
  createSelection({
    role: "radiogroup",
    name: { label: "분류 색" },
    value,
    items: createRovingFocus({
      itemRole: "radio",
      keys: "both",
      homeAndEnd: false,
      disabledItems: "skip",
    }),
  }),
);
const Group = picker.part("group", "div");
const Item = picker.part("item", "button");

function Color({ value, name }: { value: string; name: string }) {
  const isChosen = picker.useBehavior((selection) => selection.value() === value);
  return (
    <Item
      options={{ value }}
      aria-label={name}
      style={{
        appearance: "none",
        boxSizing: "border-box",
        width: 44,
        height: 44,
        margin: 0,
        padding: 0,
        border: `4px solid ${isChosen ? "var(--tide-color-text-neutral)" : "transparent"}`,
        borderRadius: "var(--tide-radius-full)",
        background: `var(--tide-color-category-${value}) padding-box`,
        color: "inherit",
        font: "inherit",
        cursor: "pointer",
      }}
    />
  );
}

export default function ColorPicker() {
  return (
    <picker.Root options="1">
      <Group
        style={{
          display: "flex",
          gap: 12,
          boxSizing: "border-box",
          padding: "var(--tide-space-card)",
          borderRadius: "var(--tide-radius-card)",
          background: "var(--tide-color-bg-card)",
        }}
      >
        <Color value="1" name="주황" />
        <Color value="2" name="파랑" />
        <Color value="3" name="자주" />
      </Group>
    </picker.Root>
  );
}
