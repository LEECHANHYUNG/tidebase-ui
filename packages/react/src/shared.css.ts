import { vars } from "@tidebase-ui/tokens";
import { style } from "@vanilla-extract/css";

/** Shows where keyboard focus is. For everything that can have focus. */
export const focusRing = style({
  selectors: {
    "&:focus-visible": {
      outline: `${vars.size.border.focus} solid ${vars.color.border.focus.default}`,
      outlineOffset: vars.space.focus,
    },
  },
});

/** For screen readers only. */
export const visuallyHidden = style({
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  border: 0,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
});
