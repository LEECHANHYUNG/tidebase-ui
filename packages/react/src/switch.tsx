"use client";

import { input as inputStyle } from "./check.css.ts";
import { join } from "./join.ts";
import * as styles from "./switch.css.ts";
import { Tick } from "./tick.tsx";
import { type CheckControlProps, useCheckControl } from "./use-check-control.ts";

export interface SwitchProps extends CheckControlProps {}

/**
 * Turns one thing on or off. `className`, `style` and `hidden` go to the box around it, and
 * every other prop to the `<input>`.
 */
export function Switch({ className, style, hidden, ...props }: SwitchProps) {
  const input = useCheckControl("Switch", props);
  return (
    <span className={join(styles.root, className)} style={style} hidden={hidden}>
      {/* biome-ignore lint/a11y/useAriaPropsForRole: a checkbox says by itself whether it is on. */}
      <input {...input} type="checkbox" role="switch" className={inputStyle} />
      <span className={styles.track} aria-hidden="true" />
      <span className={styles.thumb} aria-hidden="true">
        <Tick className={styles.tick} />
      </span>
    </span>
  );
}
