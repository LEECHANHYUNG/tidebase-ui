"use client";

import type { ReactNode } from "react";
import { createPopup, createRovingFocus } from "./behaviors/index.ts";
import { createReactParts, type PropsOf } from "./create-react-parts.tsx";

const menu = createReactParts("Menu", (id) =>
  createPopup({
    role: "menu",
    ids: { trigger: `${id}-trigger`, content: `${id}-content` },
    name: { from: "trigger" },
    items: createRovingFocus({ itemRole: "menuitem" }),
  }),
);

const Trigger = menu.part("trigger", "button");
const Content = menu.part("content", "div");
const Item = menu.part("item", "div");

/** Holds one menu. Renders no element. */
export const Menu = menu.Root;

export interface MenuTriggerProps extends PropsOf<typeof Trigger> {
  /** Also names the menu for screen readers. */
  children: ReactNode;
}

/**
 * The button that opens the menu. `onClick` runs once per press with a mouse, a
 * finger, Enter or Space. The arrow keys open the menu without running it.
 */
export const MenuTrigger: (props: MenuTriggerProps) => ReactNode = Trigger;

export interface MenuContentProps extends PropsOf<typeof Content> {
  children: ReactNode;
}

/** The surface that floats next to the trigger. */
export const MenuContent: (props: MenuContentProps) => ReactNode = Content;

export interface MenuItemProps extends Omit<PropsOf<typeof Item>, "onSelect"> {
  children: ReactNode;
  /**
   * Runs after the menu has closed. Focus is back on the trigger, or still in the
   * text field if the menu was opened by touch while one had focus.
   */
  onSelect: () => void;
}

/** One action in the menu. */
export function MenuItem({ onSelect, onClick, ...props }: MenuItemProps) {
  return (
    <Item
      {...props}
      onClick={(event) => {
        onClick?.(event);
        onSelect();
      }}
    />
  );
}
