import { vars } from "@tidebase-ui/tokens";
import { keyframes, style } from "@vanilla-extract/css";

const { bg, border, text } = vars.color;
const { body, caption, emphasis } = vars.font;

/** From the start and end of an item to its text. */
const space = 12;

/** Around the inside of the edge: outside of it the menu would cut the ring off. */
const ringInside = {
  outline: `${vars.size.border.focus} solid ${border.focus.default}`,
  outlineOffset: `calc(-1 * ${vars.size.border.focus})`,
};

// Only the opacity. Where it is comes from measuring it, and anything that moves or scales it
// would get in the way.
const appear = keyframes({ from: { opacity: 0 } });

export const content = style({
  boxSizing: "border-box",
  minWidth: "min(180px, 100%)",
  maxWidth: 320,
  margin: 0,
  padding: vars.space.menu,
  border: 0,
  borderRadius: vars.radius.menu,
  overflowX: "hidden",
  overflowY: "auto",
  // No `overscroll-behavior`: on a page that is zoomed in the menu can fill the screen, and then a
  // finger on it has to be able to move on.
  outline: "none",
  backgroundColor: bg.raised.default,
  boxShadow: vars.shadow.high,
  color: text.neutral.default,
  fontFamily: vars.font.family,
  textAlign: "start",
  // It lies next to its trigger, so also in a table or a toolbar that keeps its text on one line.
  whiteSpace: "normal",
  animation: `${appear} ${vars.duration.menu} ease-out`,
  selectors: {
    // It has focus itself while there is no item.
    "&:focus-visible": ringInside,
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { animation: "none" },
    // There are no shadows then.
    "(forced-colors: active)": { border: "1px solid CanvasText" },
  },
});

export const item = style({
  display: "flex",
  alignItems: "center",
  gap: space,
  boxSizing: "border-box",
  width: "100%",
  minHeight: vars.size.menuItem,
  margin: 0,
  paddingBlock: 8,
  paddingInline: space,
  border: 0,
  borderRadius: vars.radius.menuItem,
  outline: "none",
  backgroundColor: "transparent",
  color: text.neutral.default,
  fontFamily: vars.font.family,
  fontSize: body.size,
  fontWeight: body.weight,
  lineHeight: body.lineHeight,
  letterSpacing: "normal",
  textAlign: "start",
  textDecoration: "none",
  cursor: "pointer",
  userSelect: "none",
  WebkitUserSelect: "none",
  WebkitTapHighlightColor: "transparent",
  touchAction: "manipulation",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
    // The mouse moves focus, so this is also how it looks below the mouse.
    "&:is(:focus, [data-open])": { backgroundColor: bg.neutral.subtle.default },
    "&:active:not([data-disabled])": { backgroundColor: bg.neutral.subtle.pressed },
    "&:focus-visible": ringInside,
    "&[data-disabled]": { color: text.disabled, cursor: "default" },
  },
  "@media": {
    "(forced-colors: active)": {
      selectors: {
        "&:is(:focus, [data-open])": {
          // Or else the browser puts the color of the page behind the text, and hides it.
          forcedColorAdjust: "none",
          backgroundColor: "Highlight",
          color: "HighlightText",
        },
        "&:focus-visible": { outlineColor: "CanvasText" },
        "&[data-disabled]": { color: "GrayText" },
        "&[data-disabled]:focus": { backgroundColor: "Canvas" },
      },
    },
  },
});

/** Says that there is nothing to choose. That has to be easy to read. */
export const empty = style({
  selectors: { [`${item}&[data-disabled]`]: { color: text.neutral.subtle.default } },
  "@media": {
    "(forced-colors: active)": {
      selectors: { [`${item}&[data-disabled]`]: { color: "CanvasText" } },
    },
  },
});

export const label = style({
  flex: 1,
  minWidth: 0,
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
});

const mark = style({
  flexShrink: 0,
  width: vars.size.icon.small,
  height: vars.size.icon.small,
});

/** Its place stays free while the item is off, so that choosing it moves nothing. */
export const tick = style([
  mark,
  {
    visibility: "hidden",
    selectors: { [`${item}[data-selected] > &`]: { visibility: "visible" } },
  },
]);

/** Points to where the submenu opens. */
export const chevron = style([mark, { selectors: { "&:dir(rtl)": { scale: "-1 1" } } }]);

export const separator = style({
  boxSizing: "border-box",
  height: 0,
  margin: 0,
  marginBlock: vars.space.menu,
  marginInline: space,
  border: 0,
  borderBlockStart: `1px solid ${bg.neutral.subtle.pressed}`,
});

export const title = style({
  boxSizing: "border-box",
  paddingBlock: "8px 4px",
  paddingInline: space,
  color: text.neutral.subtle.default,
  fontSize: caption.size,
  fontWeight: emphasis.weight,
  lineHeight: caption.lineHeight,
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
});
