import { vars } from "@tidebase-ui/tokens";
import { keyframes, style } from "@vanilla-extract/css";
import { focusRing } from "./shared.css.ts";

const { bg, text } = vars.color;
const { caption, emphasis } = vars.font;
const { page } = vars.space;

/** At least as far from the edge as elsewhere, and past the home bar or the notch. */
const clear = (side: "bottom" | "left" | "right") =>
  `max(${page}, env(safe-area-inset-${side}, 0px))`;

/** Set by the script on what is around it, once it has been on the screen. */
export const STILL = "data-still";

/**
 * At the bottom of the screen. The script moves it up with `translate`, away from the tabs or
 * the on-screen keyboard. It gets nothing from what is around it, which may be any dialog.
 */
export const region = style([
  focusRing,
  {
    position: "fixed",
    top: "auto",
    bottom: clear("bottom"),
    left: clear("left"),
    right: clear("right"),
    boxSizing: "border-box",
    width: "auto",
    // As wide as the tabs at the bottom.
    maxWidth: "30rem",
    height: "auto",
    marginBlock: 0,
    marginInline: "auto",
    padding: 0,
    border: 0,
    borderRadius: vars.radius.sheet,
    overflow: "visible",
    background: "none",
    color: text.neutral.default,
    fontFamily: vars.font.family,
    fontStyle: "normal",
    letterSpacing: "normal",
    textAlign: "start",
    textTransform: "none",
    whiteSpace: "normal",
    cursor: "default",
    visibility: "visible",
    pointerEvents: "auto",
    // A finger that rests on it stops the time. It must not select text or scroll meanwhile.
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    touchAction: "none",
    "@media": { print: { display: "none" } },
    // A page can color what is behind its dialogs. A toast covers nothing.
    selectors: { "&::backdrop": { display: "none" } },
  },
]);

const slide = keyframes({ from: { opacity: 0, translate: "0 1rem" } });
const fade = keyframes({ from: { opacity: 0 } });

/** Its corners are those of a button inside plus the space around it. */
export const card = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "flex-end",
  rowGap: 8,
  boxSizing: "border-box",
  padding: 10,
  borderRadius: vars.radius.sheet,
  backgroundColor: bg.raised.default,
  boxShadow: vars.shadow.high,
  // Invisible, except in high contrast mode, where it is all that shows the shape.
  outline: "1px solid transparent",
  outlineOffset: -1,
  animation: `${slide} ${vars.duration.menu} ease-out`,
  selectors: {
    // Going into a dialog and out again shows it anew, but it is no news.
    [`[${STILL}] &`]: { animation: "none" },
  },
  "@media": { "(prefers-reduced-motion: reduce)": { animationName: fade } },
});

export const words = style({
  flex: "1 1 9rem",
  minWidth: 0,
  paddingBlock: 4,
  paddingInline: 10,
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
});

export const title = style({
  margin: 0,
  fontSize: emphasis.size,
  fontWeight: emphasis.weight,
  lineHeight: emphasis.lineHeight,
});

export const description = style({
  margin: 0,
  color: text.neutral.subtle.default,
  fontSize: caption.size,
  fontWeight: caption.weight,
  lineHeight: caption.lineHeight,
});

/** Below the words when there is no room beside them. */
export const buttons = style({
  display: "flex",
  alignItems: "center",
  gap: 8,
  minWidth: 0,
});
