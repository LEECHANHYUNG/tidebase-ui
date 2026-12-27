import { vars } from "@tidebase-ui/tokens";
import { style } from "@vanilla-extract/css";

const { emphasis } = vars.font;

/** The place to press. What there is to see lies on top of it, and is smaller. */
export const root = style({
  position: "relative",
  display: "inline-block",
  flexShrink: 0,
  boxSizing: "border-box",
  // As high as the first line of the label next to it, which can have large text.
  fontSize: emphasis.size,
  height: `max(${vars.size.control.small}, ${emphasis.lineHeight} * 1em)`,
  verticalAlign: "middle",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

/** Draws nothing itself. */
export const input = style({
  display: "block",
  boxSizing: "border-box",
  width: "100%",
  minWidth: 0,
  height: "100%",
  minHeight: 0,
  margin: 0,
  padding: 0,
  border: 0,
  borderRadius: 0,
  outline: "none",
  backgroundColor: "transparent",
  // It has no text. But the browser gives it a font of its own, and some products do too.
  color: "inherit",
  font: "inherit",
  letterSpacing: "inherit",
  appearance: "none",
  cursor: "pointer",
  touchAction: "manipulation",
  WebkitTapHighlightColor: "transparent",
  // Leaves room for the label when the browser scrolls to one with an error.
  scrollMarginBlock: "96px",
  selectors: {
    "&:is(:disabled, [data-readonly])": { cursor: "default" },
  },
});

export const isOn = ":is(:checked, :indeterminate)";
/** On, and the user can turn it off. A longer selector would win over that of `:disabled`. */
export const isOnNow = `${isOn}:not([data-readonly], :disabled)`;

/** What is drawn on top of the `<input>`. It lets every press through. */
export const drawing = style({
  position: "absolute",
  insetBlock: 0,
  marginBlock: "auto",
  boxSizing: "border-box",
  pointerEvents: "none",
});

/** The ring of `shared.css.ts`, but around the drawing. */
export const ring = style({
  selectors: {
    [`${input}:focus-visible + &`]: {
      outline: `${vars.size.border.focus} solid ${vars.color.border.focus.default}`,
      outlineOffset: vars.space.focus,
    },
  },
  "@media": {
    "(forced-colors: active)": {
      // Firefox would take the color of the mark inside, which can be that of the page.
      selectors: { [`${input}:focus-visible + &`]: { outlineColor: "CanvasText" } },
    },
  },
});
