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

/**
 * A `Field` whose control is in one of these states. Not one of the things inside of the
 * control: a disabled day in a calendar does not disable the date. They can have a `Field`
 * of their own, so for the outer one only what is in a single `Field` counts.
 */
const isControl = (state: string) => {
  const control = `[data-tide-control]${state}`;
  return `:is(${root}:has(${control}:not(${root} ${root} *)), ${root} ${root}:has(${control}))`;
};
const isRequired = isControl("[data-required]");
// A disabled <fieldset> reaches a control through `:disabled` only, and a group not even so.
const isDisabled = isControl(
  ':is(:disabled, [data-disabled], fieldset:disabled [role="group"], fieldset:disabled [role="radiogroup"])',
);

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
    [`${isDisabled} > &`]: { color: text.disabled },
  },
});

export const required = style({
  display: "none",
  marginInlineStart: 6,
  color: text.neutral.subtle.default,
  fontSize: caption.size,
  fontWeight: caption.weight,
  selectors: {
    [`${isRequired} > ${label} > &`]: { display: "inline" },
    [`${isDisabled} > ${label} > &`]: { color: "inherit" },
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
