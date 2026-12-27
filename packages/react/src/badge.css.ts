import { vars } from "@tidebase-ui/tokens";
import { style, styleVariants } from "@vanilla-extract/css";

const { bg, text } = vars.color;
const { caption, emphasis } = vars.font;

export const root = style({
  display: "inline-flex",
  alignItems: "center",
  gap: 4,
  boxSizing: "border-box",
  minWidth: 0,
  maxWidth: "100%",
  paddingBlock: 2,
  paddingInline: 10,
  // Invisible, except in high contrast mode, where it is all that shows the shape.
  border: "1px solid transparent",
  borderRadius: vars.radius.full,
  fontFamily: vars.font.family,
  fontSize: caption.size,
  fontWeight: emphasis.weight,
  lineHeight: caption.lineHeight,
  letterSpacing: "normal",
  textAlign: "start",
  verticalAlign: "middle",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

export const tones = styleVariants(
  {
    neutral: { background: bg.neutral.subtle, color: text.neutral },
    brand: { background: bg.brand.subtle, color: text.brand },
    success: { background: bg.success.subtle, color: text.success },
    warning: { background: bg.warning.subtle, color: text.warning },
    danger: { background: bg.danger.subtle, color: text.danger },
    info: { background: bg.info.subtle, color: text.info },
  },
  ({ background, color }) => ({ backgroundColor: background.default, color: color.default }),
);

export const label = style({
  minWidth: 0,
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
});
