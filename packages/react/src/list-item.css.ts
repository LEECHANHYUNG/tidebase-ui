import { vars } from "@tidebase-ui/tokens";
import { style, styleVariants } from "@vanilla-extract/css";
import { root as card, header } from "./card.css.ts";
import { focusRing } from "./shared.css.ts";

const { bg, category, icon, text } = vars.color;
const { caption, emphasis } = vars.font;

/** How far the background of a row reaches past its text, on every side of the list. */
const outset = 12;

/**
 * Rows reach into the space inside of the card, so that their text lines up with the title.
 * What is left around them, 8px, makes their corners fit into those of the card.
 */
export const group = style({
  margin: 0,
  marginInline: -outset,
  padding: 0,
  listStyle: "none",
  selectors: {
    [`${card} > &:first-child`]: { marginBlockStart: -outset },
    [`${card} > &:last-child`]: { marginBlockEnd: -outset },
    // 4px are left of the space below a title.
    [`${header} + &`]: { marginBlockStart: -8 },
  },
});

export const item = style({ margin: 0, padding: 0 });

export const row = style([
  focusRing,
  {
    position: "relative",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 12,
    boxSizing: "border-box",
    width: "100%",
    minHeight: vars.size.control.small,
    margin: 0,
    paddingBlock: 6,
    paddingInline: outset,
    border: 0,
    borderRadius: vars.radius.input,
    backgroundColor: "transparent",
    color: text.neutral.default,
    fontFamily: vars.font.family,
    fontSize: emphasis.size,
    fontWeight: emphasis.weight,
    lineHeight: emphasis.lineHeight,
    letterSpacing: "normal",
    textAlign: "start",
    textDecoration: "none",
    // Korean breaks between words only, and a word that is too long still fits.
    wordBreak: "keep-all",
    overflowWrap: "anywhere",
    selectors: {
      // Or else the next row would cover the ring.
      "&:focus-visible": { zIndex: 1 },
    },
  },
]);

export const pressable = style({
  appearance: "none",
  cursor: "pointer",
  userSelect: "none",
  WebkitUserSelect: "none",
  WebkitTapHighlightColor: "transparent",
  touchAction: "manipulation",
  transition: `background-color ${vars.duration.press}`,
  selectors: { "&:active": { backgroundColor: bg.neutral.subtle.pressed } },
  "@media": {
    // A finger has no hover: the color would stay on after the tap.
    "(hover: hover) and (pointer: fine)": {
      selectors: { "&:hover:not(:active)": { backgroundColor: bg.neutral.subtle.default } },
    },
  },
});

/** The circle behind the icon. It grows with the icon. */
export const circle = style({
  display: "grid",
  placeItems: "center",
  flexShrink: 0,
  width: "2.25rem",
  height: "2.25rem",
  borderRadius: vars.radius.full,
  backgroundColor: bg.inset.default,
  color: text.neutral.default,
});

export const categories = styleVariants(category, (color) => ({
  backgroundColor: color.default,
  color: icon.onCategory.default,
  // Some categories are too faint on a row that is pressed. This keeps the card around them.
  boxShadow: `0 0 0 3px ${bg.card.default}`,
}));

/**
 * The amount goes to the next line when less than this is left for the text. That is enough
 * for `+2,850,000원` to stay in the line on a screen that is 320px wide.
 */
export const content = style({ flex: "1 1 4rem", minWidth: 0 });

export const title = style({ display: "block" });

export const description = style({
  display: "block",
  color: text.neutral.subtle.default,
  fontSize: caption.size,
  fontWeight: caption.weight,
  lineHeight: caption.lineHeight,
  selectors: {
    "&[data-income]": { color: text.success.default, fontWeight: emphasis.weight },
  },
});

/** It breaks only where a whole line is too short for it, instead of being cut off. */
export const amount = style({
  minWidth: 0,
  marginInlineStart: "auto",
  textAlign: "end",
  fontVariantNumeric: "tabular-nums",
});
