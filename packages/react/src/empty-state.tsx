"use client";

import {
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
} from "react";
import * as styles from "./empty-state.css.ts";
import { Icon } from "./icon.tsx";
import { join } from "./join.ts";
import { resolveRender, useRender } from "./render.ts";

export interface EmptyStateProps extends HTMLAttributes<HTMLDivElement> {
  /** The title: what is not there yet. Leave it out when the heading in `render` says it. */
  children?: ReactNode;
  /**
   * One `<svg>` above the title: an icon of Lucide, such as `<ReceiptText />`, or one of the
   * product. Screen readers skip it.
   */
  icon?: ReactNode;
  /** What the user can do about it, below the title. */
  description?: ReactNode;
  /** One `<Button>` that does it, or two next to each other. */
  action?: ReactNode;
  /**
   * The heading that fits the page, such as `<h3>No expenses yet</h3>`. Without it, the title
   * is an `<h2>`. The size of the text stays the same.
   */
  render?: ReactElement;
  /** Receives the `<div>` around everything. */
  ref?: Ref<HTMLDivElement> | undefined;
}

const HEADING = { selector: "h1, h2, h3, h4, h5, h6", words: "a heading, such as `<h3>`" };

/** Says that there is nothing to show, and what to do about it. */
export function EmptyState({
  children,
  icon,
  description,
  action,
  render,
  className,
  ...props
}: EmptyStateProps) {
  const element = resolveRender(render);
  const title = useRef<HTMLElement>(null);
  const heading = useRender({
    component: "EmptyState",
    tag: "h2",
    element,
    allowed: HEADING,
    node: title,
    props: {
      className: styles.title,
      // Not only `??`: `condition && "…"` can be `false`.
      children: children || children === 0 ? children : (element?.props.children as ReactNode),
    },
  });

  useEffect(() => {
    if (process.env.NODE_ENV === "production" || title.current?.textContent?.trim()) return;
    console.error(
      "<EmptyState>: it has no title. Not everyone can tell what an icon means, so write out what is not there.",
    );
  });

  return (
    <div {...props} className={join(styles.root, className)}>
      {/* Not only `null`: `condition && <Icon />` is `false`, and `count && …` can be 0. */}
      {icon ? (
        <span className={styles.circle}>
          <Icon>{icon}</Icon>
        </span>
      ) : null}
      {heading}
      {description ? <div className={styles.description}>{description}</div> : null}
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
