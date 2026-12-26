import { vars } from "@tidebase-ui/tokens";
import { globalStyle, style } from "@vanilla-extract/css";
import { box, edge } from "./text-control.css.ts";

const start = vars.space.control.small;

export const root = style({
  position: "relative",
  display: "block",
  minWidth: 0,
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

export const input = style([
  box,
  // Not only a least height: the parts of a date are a little higher than a line of text.
  { height: `max(${vars.size.input}, 1.5em + 16px)` },
]);

/** Lies on top of the box, and lets every press through to it. */
export const icon = style({
  position: "absolute",
  insetBlock: 0,
  insetInlineStart: start,
  display: "flex",
  alignItems: "center",
  color: vars.color.text.neutral.default,
  pointerEvents: "none",
  selectors: {
    [`${root}:has(:disabled) > &`]: { color: vars.color.text.disabled },
  },
  "@media": {
    "(forced-colors: active)": {
      selectors: { [`${root}:has(:disabled) > &`]: { color: "GrayText" } },
    },
  },
});

export const withIcon = style({
  selectors: {
    [`${input}&`]: {
      paddingInlineStart: `calc(${start} + ${vars.size.icon.medium} + 10px - ${edge})`,
    },
  },
});

// Safari on an iPhone centers a date, and gives an empty one no height.
globalStyle(`${input}::-webkit-date-and-time-value`, { textAlign: "start", minHeight: "1.5em" });
// Safari draws a magnifying glass and moves the text for it.
globalStyle(`${input}::-webkit-search-decoration`, { appearance: "none" });
// Chromium and Safari draw a button that empties the field, in their own look and color.
globalStyle(`${input}::-webkit-search-cancel-button`, { display: "none" });
