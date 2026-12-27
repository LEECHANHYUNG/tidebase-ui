import type { HTMLAttributes, ReactNode, Ref } from "react";
import * as styles from "./icon.css.ts";
import { join } from "./join.ts";

export interface IconProps
  extends Omit<
    HTMLAttributes<HTMLSpanElement>,
    "aria-hidden" | "aria-label" | "aria-labelledby" | "color" | "role"
  > {
  /** One `<svg>`: an icon of Lucide, such as `<Plus />`, or one of the product. */
  children: ReactNode;
  /**
   * Grows with the text size the user chose.
   * @default "medium"
   */
  size?: "small" | "medium";
  /** What its color means. Without it, the icon has the color of the text around it. */
  tone?: "neutral" | "brand" | "success" | "warning" | "danger" | "info";
  /**
   * What screen readers say. Leave it out when the text next to the icon says the same:
   * the icon is then hidden from them.
   */
  label?: string | undefined;
  /** Use `label`. TypeScript lets any prop with a `-` pass in JSX, unless it is listed. */
  "aria-label"?: never;
  /** Use `label`. */
  "aria-labelledby"?: never;
  /** Receives the `<span>` around the icon. */
  ref?: Ref<HTMLSpanElement> | undefined;
}

/** Gives an icon its size, color and name. The product brings the icon. */
export function Icon({ size = "medium", tone, label, className, children, ...props }: IconProps) {
  return (
    <span
      {...props}
      className={join(styles.root, styles.size[size], tone && styles.tone[tone], className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {children}
    </span>
  );
}
