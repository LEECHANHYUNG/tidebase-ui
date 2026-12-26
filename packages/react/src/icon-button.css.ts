import { vars } from "@tidebase-ui/tokens";
import { globalStyle, style } from "@vanilla-extract/css";
import { root as button, label } from "./button.css.ts";

/** Round, and it stays round when a larger text size makes the icon grow. */
export const root = style({
  selectors: {
    [`${button}&`]: {
      flexShrink: 0,
      minWidth: vars.size.control.small,
      paddingInline: 8,
    },
  },
});

// Without this the icon would sit in a line of text, which is higher than it is wide.
globalStyle(`${button}${root} > ${label}`, { display: "grid" });
