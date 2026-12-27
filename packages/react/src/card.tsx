"use client";

import { type HTMLAttributes, type ReactElement, type ReactNode, type Ref, useRef } from "react";
import * as styles from "./card.css.ts";
import { join } from "./join.ts";
import { resolveRender, useRender } from "./render.ts";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** What is on the card: a `<CardTitle>`, a `<ListItemGroup>`, or anything else. */
  children: ReactNode;
  /** Receives the `<div>`. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/** A surface that lies on the page and holds what belongs together. */
export function Card({ className, ...props }: CardProps) {
  return <div {...props} className={join(styles.root, className)} />;
}

export interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  /** What the card is about. Leave it out when the heading in `render` says it. */
  children?: ReactNode;
  /**
   * How large the text is. `small` is for the title above a list, whose items are larger.
   * @default "medium"
   */
  size?: "small" | "medium";
  /** What belongs to the title, such as a sum. It is at the end, and not part of the heading. */
  end?: ReactNode;
  /**
   * The heading that fits the page, such as `<h3>Today</h3>`. Without it, the title is an
   * `<h2>`. The size of the text stays the same.
   */
  render?: ReactElement;
  /** Receives the heading. */
  ref?: Ref<HTMLHeadingElement> | undefined;
}

const HEADING = { selector: "h1, h2, h3, h4, h5, h6", words: "a heading, such as `<h3>`" };

/**
 * The title of a card. `className`, `style` and `hidden` go to the box around it, and every
 * other prop to the heading.
 */
export function CardTitle({
  size = "medium",
  end,
  render,
  className,
  style,
  hidden,
  children,
  ref,
  ...props
}: CardTitleProps) {
  const element = resolveRender(render);
  const node = useRef<HTMLElement>(null);
  const heading = useRender({
    component: "CardTitle",
    tag: "h2",
    element,
    allowed: HEADING,
    node,
    props: {
      ...props,
      ref: ref as Ref<HTMLElement> | undefined,
      className: styles.titles[size],
      children: children ?? (element?.props.children as ReactNode),
    },
  });
  return (
    <div className={join(styles.header, className)} style={style} hidden={hidden}>
      {heading}
      {end != null && <span className={styles.end}>{end}</span>}
    </div>
  );
}
