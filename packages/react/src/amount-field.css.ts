import { vars } from "@tidebase-ui/tokens";
import { style, styleVariants } from "@vanilla-extract/css";
import { box, edge } from "./text-control.css.ts";

const { amountInput, emphasis } = vars.font;
const inside = vars.space.control.small;
const least = vars.size.amountInput;

export const root = style({
  position: "relative",
  display: "block",
  width: "100%",
  minWidth: 0,
  // The size of the digits depends on the width of this box. Where the box is as wide as what
  // is in it, that would be nothing, so it says how wide it would like to be.
  containerType: "inline-size",
  containIntrinsicInlineSize: "248px",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

export const input = style([
  box,
  {
    selectors: {
      // Twice, because the file of `box` may come later.
      "&&": {
        height: `max(${least}, 1.2em + 16px)`,
        paddingBlock: `calc(max(8px, (${least} - 1.2em) / 2) - ${edge})`,
        // `12,345,678` still fits into a card on a screen that is 320px wide.
        fontSize: `max(16px, min(${amountInput.size}, 11.4cqi))`,
        fontWeight: amountInput.weight,
        fontVariantNumeric: "tabular-nums",
        lineHeight: amountInput.lineHeight,
        textAlign: "end",
      },
    },
  },
]);

/** Lies on top of the box, and lets every press through to it. */
export const unit = style({
  position: "absolute",
  insetBlock: 0,
  insetInlineEnd: inside,
  display: "flex",
  alignItems: "center",
  color: vars.color.text.neutral.default,
  fontFamily: vars.font.family,
  fontSize: emphasis.size,
  fontWeight: emphasis.weight,
  lineHeight: emphasis.lineHeight,
  whiteSpace: "nowrap",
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

/** Room for the unit, by how many wide letters it takes. CSS cannot ask how wide it is. */
export const room = styleVariants({ 1: 1, 2: 2, 3: 3, 4: 4 }, (letters) => ({
  selectors: {
    "&&&": {
      paddingInlineEnd: `calc(${inside} + ${letters} * ${emphasis.size} + 8px - ${edge})`,
    },
  },
}));
