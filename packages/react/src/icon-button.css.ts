import { vars } from "@tidebase-ui/tokens";
import { globalStyle, style } from "@vanilla-extract/css";
import { root as button, label } from "./button.css.ts";

/**
 * Round, and it stays round when a larger text size makes the icon grow. A flex or grid box
 * stretches only what is `auto`, so this keeps its shape there and still goes where the box
 * puts it.
 */
export const root = style({
  selectors: {
    [`${button}&`]: {
      flexShrink: 0,
      width: "fit-content",
      height: "fit-content",
      minWidth: vars.size.control.small,
      paddingInline: 8,
    },
  },
});

// Without this the icon would sit in a line of text, which is higher than it is wide.
globalStyle(`${button}${root} > ${label}`, { display: "grid" });
