"use client";

import type { Ref, TextareaHTMLAttributes } from "react";
import { join } from "./join.ts";
import * as styles from "./textarea.css.ts";
import { type TextControlProps, useTextControl } from "./use-text-control.ts";

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    TextControlProps {
  /**
   * How many lines it shows. It scrolls when there are more.
   * @default 3
   */
  rows?: number | undefined;
  /** Receives the `<textarea>`. */
  ref?: Ref<HTMLTextAreaElement> | undefined;
}

/** Takes several lines of text. */
export function Textarea({ rows = 3, className, ...props }: TextareaProps) {
  return (
    <textarea
      {...useTextControl<HTMLTextAreaElement, typeof props>("Textarea", props)}
      rows={rows}
      className={join(styles.root, className)}
    />
  );
}
