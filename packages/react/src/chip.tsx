import type { ReactNode } from "react";
import * as styles from "./chip.css.ts";
import { Icon } from "./icon.tsx";

/** What is inside of a chip. The mark takes the place of the icon when it is chosen. */
export function ChipContent({
  startIcon,
  children,
}: {
  startIcon: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <svg className={styles.mark} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="m5 12.5 4.5 4.5L19 7.5"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {startIcon != null && (
        <span className={styles.icon}>
          <Icon size="small">{startIcon}</Icon>
        </span>
      )}
      <span className={styles.label}>{children}</span>
    </>
  );
}
