"use client";

import { type HTMLAttributes, type ReactNode, type Ref, useEffect, useRef } from "react";
import * as styles from "./badge.css.ts";
import { Icon } from "./icon.tsx";
import { join } from "./join.ts";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** What it says. Its color and icon only repeat that, so it cannot be left out. */
  children: ReactNode;
  /**
   * What it means.
   * @default "neutral"
   */
  tone?: "neutral" | "brand" | "success" | "warning" | "danger" | "info";
  /**
   * One `<svg>` before the text: an icon of Lucide, such as `<Check />`, or one of the product.
   * Screen readers skip it.
   */
  startIcon?: ReactNode;
  /** Receives the `<span>`. */
  ref?: Ref<HTMLSpanElement> | undefined;
}

/** A few words about the state or kind of what is next to it. */
export function Badge({ tone = "neutral", startIcon, className, children, ...props }: BadgeProps) {
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" || label.current?.textContent?.trim()) return;
    console.error(
      "<Badge>: it has no text. Not everyone can tell what a color or an icon means, so write it out.",
    );
  });

  return (
    <span {...props} className={join(styles.root, styles.tones[tone], className)}>
      {/* Not only `null`: `condition && <Check />` is `false`. */}
      {startIcon ? <Icon size="small">{startIcon}</Icon> : null}
      <span ref={label} className={styles.label}>
        {children}
      </span>
    </span>
  );
}
