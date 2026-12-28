"use client";

import {
  createPopup,
  createRovingFocus,
  createTypeahead,
} from "@tidebase-ui/react/experimental/behaviors";
import { createReactParts } from "@tidebase-ui/react/experimental/behaviors/react";
import type { CSSProperties } from "react";

const sorter = createReactParts("Sorter", (id) => {
  const items = createRovingFocus({ itemRole: "menuitem" });
  return createPopup({
    role: "menu",
    ids: { trigger: `${id}-trigger`, content: `${id}-content` },
    name: { from: "trigger" },
    items,
    typeahead: createTypeahead({
      items: items.elements,
      textOf: (item) => item.textContent ?? "",
      current: () => items.elements().find((item) => item === document.activeElement),
      onMatch: (item) => item.focus(),
    }),
    position: { offset: 8 },
  });
});
const Trigger = sorter.part("trigger", "button");
const Content = sorter.part("content", "div");
const Item = sorter.part("item", "div");

const text: CSSProperties = {
  appearance: "none",
  boxSizing: "border-box",
  minHeight: 44,
  margin: 0,
  padding: "8px 16px",
  border: 0,
  borderRadius: "var(--tide-radius-menu-item)",
  background: "var(--tide-color-bg-card)",
  color: "var(--tide-color-text-neutral)",
  font: "var(--tide-font-emphasis-weight) 1rem / 1.5 var(--tide-font-family)",
  letterSpacing: "normal",
  cursor: "pointer",
};

export default function Popup() {
  return (
    <sorter.Root>
      <Trigger style={text}>순서 바꾸기</Trigger>
      <Content
        style={{
          ...text,
          padding: 8,
          borderRadius: "var(--tide-radius-menu)",
          boxShadow: "var(--tide-shadow-high)",
        }}
      >
        {["최근 내역부터", "큰 금액부터", "가게 이름부터"].map((name) => (
          <Item key={name} style={text}>
            {name}
          </Item>
        ))}
      </Content>
    </sorter.Root>
  );
}
