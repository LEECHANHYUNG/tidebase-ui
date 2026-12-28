import { vars } from "@tidebase-ui/tokens";
import { style, styleVariants } from "@vanilla-extract/css";
import { focusRing } from "./shared.css.ts";

const { bg, text } = vars.color;
const { body, caption, emphasis } = vars.font;

export const root = style([
  // The ring is for when a banner before it closes, and focus comes to the card.
  focusRing,
  {
    // Keeps the margins of what is inside from sticking out.
    display: "flow-root",
    boxSizing: "border-box",
    minWidth: 0,
    padding: vars.space.card,
    borderRadius: vars.radius.card,
    backgroundColor: bg.card.default,
    boxShadow: vars.shadow.low,
    // Invisible, except in high contrast mode, where it is all that shows the shape.
    outline: "1px solid transparent",
    outlineOffset: -1,
    color: text.neutral.default,
    fontFamily: vars.font.family,
    fontSize: body.size,
    fontWeight: body.weight,
    lineHeight: body.lineHeight,
    letterSpacing: "normal",
    selectors: {
      // The `display` above would win over the browser's own rule for `hidden`.
      "&[hidden]": { display: "none" },
    },
  },
]);

/** The title and what is at its end. The end goes to a line of its own when it has no room. */
export const header = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  columnGap: 12,
  marginBlockEnd: 12,
  fontFamily: vars.font.family,
  letterSpacing: "normal",
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
  selectors: { "&[hidden]": { display: "none" } },
});

const title = style({
  flex: "1 1 6rem",
  minWidth: 0,
  margin: 0,
  color: text.neutral.default,
  fontFamily: "inherit",
  fontWeight: emphasis.weight,
  letterSpacing: "inherit",
});

export const titles = styleVariants({ small: caption, medium: emphasis }, (font) => [
  title,
  { fontSize: font.size, lineHeight: font.lineHeight },
]);

export const end = style({
  minWidth: 0,
  marginInlineStart: "auto",
  color: text.neutral.subtle.default,
  fontSize: caption.size,
  fontWeight: emphasis.weight,
  lineHeight: caption.lineHeight,
  fontVariantNumeric: "tabular-nums",
});
