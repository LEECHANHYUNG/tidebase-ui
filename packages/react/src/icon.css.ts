import { vars } from "@tidebase-ui/tokens";
import { globalStyle, style, styleVariants } from "@vanilla-extract/css";

const { text } = vars.color;

export const root = style({
  display: "inline-block",
  flexShrink: 0,
  verticalAlign: "middle",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

// An icon brings a size of its own, which this replaces.
globalStyle(`${root} > svg`, { display: "block", width: "100%", height: "100%" });

export const size = styleVariants(vars.size.icon, (side) => ({ width: side, height: side }));

export const tone = styleVariants(
  {
    neutral: text.neutral,
    brand: text.brand,
    success: text.success,
    warning: text.warning,
    danger: text.danger,
    info: text.info,
  },
  (color) => ({ color: color.default }),
);
