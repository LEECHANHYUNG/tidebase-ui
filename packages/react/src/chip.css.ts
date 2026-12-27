import { vars } from "@tidebase-ui/tokens";
import { style } from "@vanilla-extract/css";
import { focusRing } from "./shared.css.ts";

const { bg, border, text } = vars.color;
const { caption, emphasis } = vars.font;

const space = 12;
const gap = 6;
const markSize = vars.size.icon.small;

/** One thing to choose. The attributes that a selection puts on it decide how it looks. */
export const root = style([
  focusRing,
  {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap,
    boxSizing: "border-box",
    minWidth: 0,
    maxWidth: "100%",
    minHeight: vars.size.control.small,
    margin: 0,
    paddingBlock: 8,
    paddingInline: space,
    // Invisible, except with an error, and in high contrast mode, where it is what shows the shape.
    border: `${vars.size.border.input} solid transparent`,
    borderRadius: vars.radius.full,
    backgroundColor: bg.neutral.subtle.default,
    color: text.neutral.default,
    fontFamily: vars.font.family,
    fontSize: caption.size,
    fontWeight: emphasis.weight,
    lineHeight: caption.lineHeight,
    letterSpacing: "normal",
    textAlign: "center",
    appearance: "none",
    cursor: "pointer",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
    transition: `background-color ${vars.duration.press}`,
    // Leaves room for the label when the browser scrolls to a group with an error.
    scrollMarginBlock: "96px",
    selectors: {
      // The `display` above would win over the browser's own rule for `hidden`.
      "&[hidden]": { display: "none" },
      // Keeps the place of the mark free on both sides, so that choosing it changes no width
      // and no line breaks somewhere else.
      "&:not([data-selected], [data-icon])": {
        paddingInline: `calc(${space}px + (${markSize} + ${gap}px) / 2)`,
      },
      "&[data-selected]": { backgroundColor: bg.brand.bold.default, color: text.onBold.default },
      "[data-invalid] > &": { borderColor: border.danger.default },
      "[data-readonly] > &": { cursor: "default" },
      "[data-readonly] > &:not([data-selected])": { backgroundColor: "transparent" },
      "&:disabled": {
        borderColor: "transparent",
        backgroundColor: bg.disabled,
        color: text.disabled,
        cursor: "default",
      },
      "&:active:not([data-selected], :disabled, [data-readonly] > *)": {
        backgroundColor: bg.neutral.subtle.pressed,
      },
      "&[data-selected]:active:not(:disabled, [data-readonly] > *)": {
        backgroundColor: bg.brand.bold.pressed,
      },
    },
    "@media": {
      // A finger has no hover: the color would stay on after the tap.
      "(hover: hover) and (pointer: fine)": {
        selectors: {
          "&:hover:not(:active, [data-selected], :disabled, [data-readonly] > *)": {
            backgroundColor: bg.neutral.subtle.hover,
          },
          "&[data-selected]:hover:not(:active, :disabled, [data-readonly] > *)": {
            backgroundColor: bg.brand.bold.hover,
          },
        },
      },
      "(forced-colors: active)": {
        selectors: {
          "&[data-selected]": { backgroundColor: "SelectedItem", color: "SelectedItemText" },
          // Firefox would draw it in the color of the text, which nobody can see on the page.
          "&[data-selected]:focus-visible": { outlineColor: "CanvasText" },
          "&:disabled": {
            borderColor: "GrayText",
            backgroundColor: "ButtonFace",
            color: "GrayText",
          },
        },
      },
    },
  },
]);

export const mark = style({
  display: "none",
  flexShrink: 0,
  width: markSize,
  height: markSize,
  selectors: { [`${root}[data-selected] > &`]: { display: "block" } },
});

/** Makes room for the mark, which is as large. */
export const icon = style({
  display: "flex",
  flexShrink: 0,
  selectors: { [`${root}[data-selected] > &`]: { display: "none" } },
});

export const label = style({
  minWidth: 0,
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "break-word",
});

/** Several of them, on as many lines as they need. */
export const wrapping = style({
  position: "relative",
  display: "flex",
  flexWrap: "wrap",
  gap,
  minWidth: 0,
  selectors: { "&[hidden]": { display: "none" } },
});
