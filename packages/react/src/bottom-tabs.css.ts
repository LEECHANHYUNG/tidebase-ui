import { vars } from "@tidebase-ui/tokens";
import { globalStyle, style } from "@vanilla-extract/css";
import { focusRing } from "./shared.css.ts";

const { bg, text } = vars.color;
const { caption, emphasis } = vars.font;
const { page } = vars.space;

/** Around the items. The corners of the bar are those of an item plus this. */
const inset = 6;
const itemSpace = 8;

/** At least as far from the edge as elsewhere, and past the home bar or the notch. */
const clear = (side: "bottom" | "left" | "right") =>
  `max(${page}, env(safe-area-inset-${side}, 0px))`;

/**
 * Sticks to the bottom of the screen, and takes its own room at the end of the page, so that
 * it covers nothing there. The space next to the bar belongs to what is behind it.
 */
export const root = style({
  position: "sticky",
  insetBlockEnd: 0,
  // Above what is later than it or lifts itself, such as the row of a list with focus.
  zIndex: 1,
  display: "flex",
  justifyContent: "center",
  flexShrink: 0,
  boxSizing: "border-box",
  // On a page that is shorter than the screen, in a column that is as high as the screen.
  marginBlockStart: "auto",
  paddingBlockStart: page,
  paddingBlockEnd: clear("bottom"),
  paddingLeft: clear("left"),
  paddingRight: clear("right"),
  pointerEvents: "none",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
  // On paper it would be on every page, over what is written there.
  "@media": { print: { position: "static" } },
});

/** As high as `root` is with names on one line. */
const room = `calc(${page} + ${2 * inset}px + max(${vars.size.bottomTab}, ${vars.size.icon.medium} + ${caption.size} * ${caption.lineHeight} + ${2 * itemSpace}px) + ${clear("bottom")})`;

/** Set by the script when something else hides it, such as a media query. */
export const HIDDEN = "data-hidden";
/** An `<Activity>` hides with `style`, and no script of ours runs in there. */
const hidden = ["[hidden]", '[style*="display: none"]']
  .flatMap((it) => [it, `${it} *`])
  .concat(`[${HIDDEN}]`)
  .join(", ");

// Or else the browser would scroll to something that gets focus, and leave it behind the bar.
globalStyle(`:root:has(${root}:not(${hidden}))`, { scrollPaddingBlockEnd: room });

export const bar = style({
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: "minmax(0, 1fr)",
  boxSizing: "border-box",
  width: "100%",
  // Wider than any phone. Further apart the items would not look like one thing.
  maxWidth: "30rem",
  margin: 0,
  padding: inset,
  listStyle: "none",
  borderRadius: vars.radius.sheet,
  backgroundColor: bg.card.default,
  boxShadow: vars.shadow.high,
  // Invisible, except in high contrast mode, where it is all that shows the shape.
  outline: "1px solid transparent",
  outlineOffset: -1,
  pointerEvents: "auto",
});

export const item = style({
  display: "grid",
  minWidth: 0,
  margin: 0,
  padding: 0,
  selectors: { "&[hidden]": { display: "none" } },
});

export const link = style([
  focusRing,
  {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    minWidth: 0,
    minHeight: vars.size.bottomTab,
    margin: 0,
    paddingBlock: itemSpace,
    paddingInline: 4,
    borderRadius: vars.radius.card,
    color: text.neutral.subtle.default,
    fontFamily: vars.font.family,
    fontSize: caption.size,
    fontWeight: emphasis.weight,
    lineHeight: caption.lineHeight,
    letterSpacing: "normal",
    textAlign: "center",
    textDecoration: "none",
    // Korean breaks between words only, and a word that is too long still fits.
    wordBreak: "keep-all",
    overflowWrap: "anywhere",
    cursor: "pointer",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
    // The bar lies in the room that is kept free for it above. Without this the browser would
    // scroll the page to get the link out of there, again with each one that gets focus.
    scrollMarginBlock: `${room} calc(-1 * ${room})`,
    transition: `background-color ${vars.duration.press}`,
    selectors: {
      // Or else the one beside it covers a part of the focus ring.
      "&:focus-visible": { zIndex: 1 },
      "&:active": { backgroundColor: bg.neutral.subtle.pressed },
      "&[data-current]": { backgroundColor: bg.brand.bold.default, color: text.onBold.default },
      "&[data-current]:active": { backgroundColor: bg.brand.bold.pressed },
    },
    "@media": {
      // A finger has no hover: the color would stay on after the tap.
      "(hover: hover) and (pointer: fine)": {
        selectors: {
          "&:hover:not(:active, [data-current])": { backgroundColor: bg.neutral.subtle.default },
          "&[data-current]:hover:not(:active)": { backgroundColor: bg.brand.bold.hover },
        },
      },
      "(forced-colors: active)": {
        selectors: {
          "&[data-current]": {
            // Without it the browser puts its own color behind the words of a link.
            forcedColorAdjust: "none",
            backgroundColor: "SelectedItem",
            color: "SelectedItemText",
          },
          "&[data-current]:focus-visible": { outlineColor: "CanvasText" },
        },
      },
    },
  },
]);
