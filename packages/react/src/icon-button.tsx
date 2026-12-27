import type { ReactNode } from "react";
import { Button, type ButtonProps } from "./button.tsx";
import { Icon } from "./icon.tsx";
import * as styles from "./icon-button.css.ts";
import { join } from "./join.ts";

export interface IconButtonProps
  extends Omit<ButtonProps, "aria-label" | "aria-labelledby" | "children" | "size"> {
  /** What the button does, for screen readers. Nothing on the screen says it. */
  label: string;
  /** Use `label`. TypeScript lets any prop with a `-` pass in JSX, unless it is listed. */
  "aria-label"?: never;
  /** Use `label`. This would win over it. */
  "aria-labelledby"?: never;
  /** One `<svg>`: an icon of Lucide, such as `<Plus />`, or one of the product. */
  children: ReactNode;
}

/** A round button that shows only an icon. It does everything that `Button` does. */
export function IconButton({ label, className, children, ...props }: IconButtonProps) {
  return (
    <Button
      {...props}
      aria-label={label}
      size="small"
      className={join(styles.root, className) ?? ""}
    >
      <Icon>{children}</Icon>
    </Button>
  );
}
