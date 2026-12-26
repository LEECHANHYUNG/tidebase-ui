import { vars } from "@tidebase-ui/tokens";
import { globalStyle, style } from "@vanilla-extract/css";

const { text } = vars.color;
const { body, caption, emphasis } = vars.font;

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

// A checkbox and a switch are next to their label. Both can be pressed, so there is no space
// between them that does nothing, and the first line of the label is in the middle of its row.
const isBeside = isControl('[type="checkbox"]');
const isBefore = isControl('[type="checkbox"]:not([role="switch"])');
const isAfter = isControl('[type="checkbox"][role="switch"]');
const control = ":has([data-tide-control])";

globalStyle(isBeside, { rowGap: 0 });
globalStyle(isBefore, { gridTemplateColumns: "auto minmax(0, 1fr)" });
globalStyle(isAfter, { gridTemplateColumns: "minmax(0, 1fr) auto", columnGap: 12 });
globalStyle(`${isBefore} > *`, {
  gridColumn: 2,
  boxSizing: "border-box",
  paddingInlineStart: 4,
});
globalStyle(`${isAfter} > *`, { gridColumn: 1 });
globalStyle(`${isBeside} > :is(${label}, ${control})`, { gridRow: 1 });
globalStyle(`${isBefore} > ${control}`, {
  gridColumn: 1,
  padding: 0,
  // What there is to see begins where other fields do. The place to press is wider.
  marginInlineStart: -8,
});
globalStyle(`${isAfter} > ${control}`, { gridColumn: 2 });
globalStyle(`${isBeside} > ${label}`, {
  boxSizing: "border-box",
  minHeight: vars.size.control.small,
  paddingBlock: `max(0px, (${vars.size.control.small} - ${emphasis.lineHeight} * 1em) / 2)`,
  fontWeight: body.weight,
  cursor: "pointer",
});
globalStyle(`${isControl('[type="checkbox"]:is(:disabled, [data-readonly])')} > ${label}`, {
  cursor: "default",
});
globalStyle(`${isBeside} > ${description} ~ ${error}`, { marginBlockStart: 6 });
