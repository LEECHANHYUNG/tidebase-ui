import { vars } from "@tidebase-ui/tokens";
import { style, styleVariants } from "@vanilla-extract/css";
import { focusRing } from "./shared.css.ts";

const { bg, text } = vars.color;
const { body, emphasis } = vars.font;

const space = 12;
/** From the edge of a tab to its mark. The focus ring lies in between. */
const edge = 4;
const thickness = 3;

const hideable = { "&[hidden]": { display: "none" } };

export const root = styleVariants({
  horizontal: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    alignContent: "start",
    gap: 16,
    // The `display` above would win over the browser's own rule for `hidden`.
    selectors: hideable,
  },
  vertical: {
    display: "grid",
    gridTemplateColumns: "fit-content(40%) minmax(0, 1fr)",
    alignItems: "start",
    gap: 16,
    selectors: hideable,
  },
});

/** Tabs that do not fit are scrolled to. */
export const scroller = styleVariants({
  horizontal: {
    minWidth: 0,
    overflowX: "auto",
    overflowY: "hidden",
    // At the end it does not go on to scroll the page, or go back to the last one.
    overscrollBehaviorX: "contain",
    // Shows a little of the next tab beside the one with focus.
    scrollPaddingInline: 32,
    scrollbarWidth: "none",
    selectors: { ...hideable, "&::-webkit-scrollbar": { display: "none" } },
  },
  vertical: { minWidth: 0, selectors: hideable },
});

export const list = styleVariants({
  horizontal: { display: "flex", width: "max-content", minWidth: "100%" },
  vertical: { display: "grid" },
});

export const tab = style([
  focusRing,
  {
    position: "relative",
    display: "flex",
    alignItems: "center",
    boxSizing: "border-box",
    minHeight: vars.size.control.small,
    margin: 0,
    paddingBlock: 8,
    paddingInline: space,
    border: 0,
    borderRadius: vars.radius.menuItem,
    backgroundColor: "transparent",
    color: text.neutral.subtle.default,
    fontFamily: vars.font.family,
    fontSize: emphasis.size,
    fontWeight: emphasis.weight,
    lineHeight: emphasis.lineHeight,
    letterSpacing: "normal",
    textAlign: "start",
    textDecoration: "none",
    appearance: "none",
    cursor: "pointer",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
    transition: `background-color ${vars.duration.press}`,
    selectors: {
      "&[hidden]": { display: "none" },
      // Inside, because what scrolls would cut it off.
      "&:focus-visible": { outlineOffset: `calc(-1 * ${vars.size.border.focus})` },
      "&[data-selected]": { color: text.neutral.default },
      // The color alone is close to the one of a tab that is not chosen.
      "&:is([data-disabled], :disabled)": {
        color: text.disabled,
        fontWeight: body.weight,
        cursor: "default",
      },
      "&:active:not([data-disabled], :disabled)": { backgroundColor: bg.neutral.subtle.pressed },
      "[role=tablist]:not([aria-orientation=vertical]) > &": {
        flexShrink: 0,
        whiteSpace: "nowrap",
      },
      "[aria-orientation=vertical] > &": {
        paddingInlineStart: edge + thickness + space,
        // Korean breaks between words only, and a word that is too long still fits.
        wordBreak: "keep-all",
        overflowWrap: "anywhere",
      },
    },
    "@media": {
      // A finger has no hover: the color would stay on after the tap.
      "(hover: hover) and (pointer: fine)": {
        selectors: {
          "&:hover:not(:active, [data-disabled], :disabled)": {
            backgroundColor: bg.neutral.subtle.default,
          },
        },
      },
      "(forced-colors: active)": {
        selectors: { "&:is([data-disabled], :disabled)": { color: "GrayText" } },
      },
    },
  },
]);

/**
 * The bar that marks the chosen tab. It is a part of that tab, so it is in the right place
 * before any script runs and whatever changes its size. `tabs.tsx` only lets it slide there.
 */
export const mark = style({
  position: "absolute",
  display: "none",
  borderRadius: vars.radius.full,
  backgroundColor: bg.brand.bold.default,
  pointerEvents: "none",
  // There is no animation of this kind. The script reads how long the way takes.
  animationDuration: vars.duration.menu,
  selectors: {
    [`${tab}[data-selected] > &`]: { display: "block" },
    [`[role=tablist]:not([aria-orientation=vertical]) > ${tab} > &`]: {
      insetInline: space,
      insetBlockEnd: edge,
      height: thickness,
    },
    [`[aria-orientation=vertical] > ${tab} > &`]: {
      insetBlock: 10,
      insetInlineStart: edge,
      width: thickness,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": { animationDuration: "0s" },
    "(forced-colors: active)": { backgroundColor: "SelectedItem" },
  },
});

export const panel = style([
  focusRing,
  {
    minWidth: 0,
    selectors: {
      // Two contents would show at once if the product gave it a `display` for its layout.
      "&[hidden]": { display: "none !important" },
    },
  },
]);
