"use client";

import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { Icon } from "./icon.tsx";
import { join } from "./join.ts";
import * as styles from "./text-field.css.ts";
import { type TextControlProps, useTextControl } from "./use-text-control.ts";

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type">,
    TextControlProps {
  /**
   * What kind of text it takes. The browser picks the keyboard and checks the text by it.
   * @default "text"
   */
  type?:
    | "text"
    | "email"
    | "url"
    | "tel"
    | "password"
    | "search"
    | "number"
    | "date"
    | "month"
    | "week"
    | "time"
    | "datetime-local"
    | undefined;
  /**
   * One `<svg>` before the text: an icon of Lucide, such as `<Store />`, or one of the
   * product. Screen readers skip it, so the label has to say the same.
   */
  startIcon?: ReactNode;
  /** Receives the `<input>`. */
  ref?: Ref<HTMLInputElement> | undefined;
}

/**
 * Takes one line of text. `className`, `style` and `hidden` go to the box around it, and
 * every other prop to the `<input>`.
 */
export function TextField({
  type = "text",
  startIcon,
  className,
  style,
  hidden,
  ...props
}: TextFieldProps) {
  const input = useTextControl<HTMLInputElement, typeof props>("TextField", props);
  return (
    <span className={join(styles.root, className)} style={style} hidden={hidden}>
      <input
        {...input}
        type={type}
        className={join(styles.input, startIcon != null && styles.withIcon)}
      />
      {startIcon != null && (
        <span className={styles.icon}>
          <Icon>{startIcon}</Icon>
        </span>
      )}
    </span>
  );
}
