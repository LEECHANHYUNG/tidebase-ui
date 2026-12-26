import { vars } from "@tidebase-ui/tokens";
import { style } from "@vanilla-extract/css";

const { text } = vars.color;
const { caption, emphasis } = vars.font;

/** Korean breaks between words only, and a word that is too long still fits. */
const wrap = { minWidth: 0, wordBreak: "keep-all", overflowWrap: "break-word" } as const;

export const root = style({
  display: "grid",
  // A long word in here would otherwise make the column wider than the screen.
  gridTemplateColumns: "minmax(0, 1fr)",
  rowGap: 6,
  textAlign: "start",
  fontFamily: vars.font.family,
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

export const label = style({
  ...wrap,
  // As wide as its text, so that a press on the empty space next to it does nothing.
  justifySelf: "start",
  maxWidth: "100%",
  color: text.neutral.default,
  fontSize: emphasis.size,
  fontWeight: emphasis.weight,
  lineHeight: emphasis.lineHeight,
  WebkitTapHighlightColor: "transparent",
  selectors: {
    // A disabled <fieldset> reaches the control through `:disabled` only.
    [`${root}:has(:disabled, [data-disabled]) > &`]: { color: text.disabled },
  },
});

export const required = style({
  display: "none",
  marginInlineStart: 6,
  color: text.neutral.subtle.default,
  fontSize: caption.size,
  fontWeight: caption.weight,
  selectors: {
    [`${root}:has([data-required]) &`]: { display: "inline" },
    [`${root}:has(:disabled, [data-disabled]) &`]: { color: "inherit" },
  },
});

export const description = style({
  ...wrap,
  color: text.neutral.subtle.default,
  fontSize: caption.size,
  fontWeight: caption.weight,
  lineHeight: caption.lineHeight,
});

export const error = style({
  display: "flex",
  gap: 6,
  color: text.danger.default,
  fontSize: caption.size,
  fontWeight: caption.weight,
  lineHeight: caption.lineHeight,
});

export const errorMark = style({
  flexShrink: 0,
  width: "1.25em",
  height: "1.25em",
  // Half of what the line is higher than the mark, so it sits in the middle of the first line.
  marginBlockStart: "0.125em",
});

export const errorText = style(wrap);
