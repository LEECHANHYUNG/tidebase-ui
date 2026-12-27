import { vars } from "@tidebase-ui/tokens";
import { createVar, style } from "@vanilla-extract/css";
import { focusRing } from "./shared.css.ts";

const { bg, border, text } = vars.color;
const { body } = vars.font;

/**
 * How thick the border is now. An error makes it thicker. Whatever is inside takes it off
 * its padding, so that neither the text nor what is below moves.
 */
export const edge = createVar();
const isDisabled = "&:is([data-disabled], :disabled)";

/** The box to type in, with one line or with several. */
export const box = style([
  focusRing,
  {
    vars: { [edge]: vars.size.border.input },
    display: "block",
    boxSizing: "border-box",
    width: "100%",
    minWidth: 0,
    minHeight: vars.size.input,
    margin: 0,
    // Leaves exactly one line. With space to spare, Safari on an iPhone puts a date at the top.
    paddingBlock: `calc(max(8px, (${vars.size.input} - 1.5em) / 2) - ${edge})`,
    paddingInline: `calc(${vars.space.control.small} - ${edge})`,
    border: `${edge} solid ${border.neutral.default}`,
    borderRadius: vars.radius.input,
    backgroundColor: bg.inset.default,
    color: text.neutral.default,
    fontFamily: vars.font.family,
    // Safari on an iPhone zooms in on a field with smaller text, and stays there. The token
    // is in `rem`, so a product with a smaller root would get there.
    fontSize: `max(16px, ${body.size})`,
    fontWeight: body.weight,
    lineHeight: body.lineHeight,
    letterSpacing: "normal",
    textAlign: "start",
    appearance: "none",
    WebkitTapHighlightColor: "transparent",
    // Leaves room for the label when the browser scrolls to a field with an error.
    scrollMarginBlock: "96px",
    selectors: {
      "&::placeholder": { color: text.neutral.subtle.default, opacity: 1 },
      "&:read-only:not(:disabled)": { backgroundColor: "transparent" },
      "&[data-invalid]": {
        vars: { [edge]: vars.size.border.danger },
        borderColor: border.danger.default,
      },
      // The browser puts its own colors on what it fills in, and only these two get past it.
      "&:autofill": {
        boxShadow: `inset 0 0 0 100vmax ${bg.inset.default}`,
        WebkitTextFillColor: text.neutral.default,
        caretColor: text.neutral.default,
      },
      [isDisabled]: {
        borderColor: "transparent",
        backgroundColor: bg.disabled,
        boxShadow: "none",
        color: text.disabled,
        // Safari makes the text of a disabled field paler still.
        WebkitTextFillColor: text.disabled,
        opacity: 1,
        cursor: "default",
      },
      "&:disabled::placeholder": { color: text.disabled },
    },
    "@media": {
      "(forced-colors: active)": {
        selectors: { [isDisabled]: { borderColor: "GrayText", color: "GrayText" } },
      },
    },
  },
]);
