import { vars } from "@tidebase-ui/tokens";
import { keyframes, style } from "@vanilla-extract/css";

const { bg, text } = vars.color;
const { caption, emphasis } = vars.font;

export const root = style({
  // A block, so that it fills what it is in, and `min-width` for a row of a flex box.
  display: "block",
  boxSizing: "border-box",
  minWidth: 0,
  fontFamily: vars.font.family,
  letterSpacing: "normal",
  textAlign: "start",
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

/** The label and the value. The value goes to a line of its own when it has no room. */
export const header = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  columnGap: 12,
  marginBlockEnd: 8,
});

export const label = style({
  flex: "1 1 6rem",
  minWidth: 0,
  color: text.neutral.default,
  fontSize: emphasis.size,
  fontWeight: emphasis.weight,
  lineHeight: emphasis.lineHeight,
});

export const value = style({
  minWidth: 0,
  marginInlineStart: "auto",
  color: text.neutral.subtle.default,
  fontSize: caption.size,
  fontWeight: emphasis.weight,
  lineHeight: caption.lineHeight,
  fontVariantNumeric: "tabular-nums",
});

/** The empty part. It cuts off what slides in and out of it. */
export const track = style({
  display: "block",
  height: vars.size.progressBar,
  overflow: "hidden",
  borderRadius: vars.radius.full,
  backgroundColor: bg.neutral.subtle.default,
  // Invisible, except in high contrast mode, where it is all that shows the empty part.
  outline: "1px solid transparent",
  outlineOffset: -1,
});

const slide = keyframes({ from: { translate: "-40%" }, to: { translate: "100%" } });
const fade = keyframes({ "50%": { opacity: 0.4 } });

/** Its bars start at the left, whichever way the text runs, so it is mirrored. */
export const drawing = style({
  display: "block",
  width: "100%",
  height: "100%",
  selectors: { "&:dir(rtl)": { transform: "scaleX(-1)" } },
});

export const sliding = style({
  animation: `${slide} 1.6s ease-in-out infinite`,
  "@media": {
    "(prefers-reduced-motion: reduce)": { animation: `${fade} 2s ease-in-out infinite` },
  },
});

export const bar = style({
  height: vars.size.progressBar,
  rx: `calc(${vars.size.progressBar} / 2)`,
  fill: bg.brand.bold.default,
  // Unlike a background, the system does not replace the colors of a drawing.
  "@media": { "(forced-colors: active)": { fill: "CanvasText" } },
});

/** The least there is to see of a bar that is not empty: a dot. */
export const dot = style({ width: vars.size.progressBar });

/** What slides. Without movement all of the bar fades, or it would look like a value. */
export const part = style({
  width: "40%",
  "@media": { "(prefers-reduced-motion: reduce)": { width: "100%" } },
});
