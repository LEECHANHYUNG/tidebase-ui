"use client";

import type { HTMLAttributes, ReactNode, Ref } from "react";
import { createSelection } from "./behaviors/index.ts";
import * as styles from "./chip.css.ts";
import { ChipContent } from "./chip.tsx";
import { createReactParts, type PartProps } from "./create-react-parts.tsx";
import { join } from "./join.ts";

interface Options {
  value: readonly string[] | undefined;
  defaultValue: readonly string[];
  onValueChange: ((value: string[]) => void) | undefined;
  disabled: boolean;
}

const chips = createReactParts(
  "FilterChips",
  (_id, { value, defaultValue, disabled }: Options) =>
    createSelection({
      role: "group",
      name: { from: "element" },
      value: value ?? defaultValue,
      disabled,
    }),
  (selection, { value, onValueChange, disabled }) =>
    selection.update({
      ...(value && { value }),
      controlled: value !== undefined,
      onValueChange: onValueChange && ((next) => onValueChange([...next])),
      disabled,
    }),
);
const Group = chips.part("group", "div");
const Item = chips.part("item", "button");

export interface FilterChipsProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "role" | "tabIndex"> {
  /**
   * The values of the chips that are on, when the product keeps them. Change it in
   * `onValueChange`, or no chip can be turned on or off.
   */
  value?: readonly string[] | undefined;
  /**
   * The values of the chips that are on at first. From then on the component keeps them.
   * @default []
   */
  defaultValue?: readonly string[] | undefined;
  /**
   * Runs once each time the user turns a chip on or off, with the values of all that are on
   * now, in the order in which they were turned on.
   */
  onValueChange?: ((value: string[]) => void) | undefined;
  /**
   * Takes all chips out of use and out of the Tab order.
   * @default false
   */
  disabled?: boolean | undefined;
  /** The chips, each a `<FilterChipsItem>`. */
  children: ReactNode;
  /** Receives the `<div>` around the chips. */
  ref?: Ref<HTMLDivElement> | undefined;
}

const NONE: readonly string[] = [];

/** Chips that are turned on and off, each by itself. Give it an `aria-label`. */
export function FilterChips({
  value,
  defaultValue = NONE,
  onValueChange,
  disabled = false,
  className,
  ...props
}: FilterChipsProps) {
  return (
    <chips.Root options={{ value, defaultValue, onValueChange, disabled }}>
      <Group {...props} className={join(styles.wrapping, className)} />
    </chips.Root>
  );
}

export interface FilterChipsItemProps extends PartProps<"button"> {
  /** What `value` of `<FilterChips>` calls this chip. No two may have the same. */
  value: string;
  /**
   * Takes the chip out of use and out of the Tab order. It stays on if it is on.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * One `<svg>` before the text: an icon of Lucide, such as `<Bus />`, or one of the product.
   * Screen readers skip it. A check mark takes its place while the chip is on.
   */
  startIcon?: ReactNode;
  /** What the chip says. */
  children: ReactNode;
  /** Receives the `<button>`. */
  ref?: Ref<HTMLButtonElement> | undefined;
}

/** One chip that is on or off. */
export function FilterChipsItem({
  value,
  disabled = false,
  startIcon,
  className,
  children,
  ...props
}: FilterChipsItemProps) {
  return (
    <Item
      {...props}
      {...(startIcon != null && { "data-icon": "" })}
      options={{ value, disabled }}
      className={join(styles.root, className)}
    >
      <ChipContent startIcon={startIcon}>{children}</ChipContent>
    </Item>
  );
}
