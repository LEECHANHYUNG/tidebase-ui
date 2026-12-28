import { vars } from "@tidebase-ui/tokens";
import { globalStyle, keyframes, style } from "@vanilla-extract/css";

const { bg, border, text } = vars.color;
const { body, title: titleFont } = vars.font;

/** Inside the edge, and as wide as the round button to close it leaves around itself. */
const space = 24;

// What the on-screen keyboard leaves free. See behaviors/modal.ts.
const visibleTop = "var(--tide-visible-top, 0px)";
const visibleHeight = "var(--tide-visible-height, 100dvh)";

const appear = keyframes({ from: { opacity: 0 } });

export const content = style({
  position: "fixed",
  top: visibleTop,
  bottom: `calc(100dvh - ${visibleTop} - ${visibleHeight})`,
  insetInline: 0,
  boxSizing: "border-box",
  width: `calc(100% - 2 * ${vars.space.page})`,
  maxWidth: 400,
  height: "fit-content",
  // All of it scrolls, also the buttons: on a low screen they would leave no room for the text.
  maxHeight: `calc(${visibleHeight} - 2 * ${vars.space.page})`,
  margin: "auto",
  padding: space,
  border: 0,
  borderRadius: vars.radius.sheet,
  overflowX: "hidden",
  overflowY: "auto",
  outline: "none",
  // Also where the page around it takes no presses, or is hidden without the mouse.
  pointerEvents: "auto",
  visibility: "visible",
  backgroundColor: bg.raised.default,
  boxShadow: vars.shadow.high,
  color: text.neutral.default,
  fontFamily: vars.font.family,
  fontSize: body.size,
  fontWeight: body.weight,
  lineHeight: body.lineHeight,
  letterSpacing: "normal",
  textAlign: "start",
  whiteSpace: "normal",
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
  animation: `${appear} ${vars.duration.menu} ease-out`,
  "::backdrop": {
    backgroundColor: bg.backdrop.default,
    animation: `${appear} ${vars.duration.menu} ease-out`,
  },
  selectors: {
    // Moved in the document, it is open but covers nothing, until it is shown again.
    "&:not(:modal)": { display: "none" },
    // It has focus itself while there is nothing better. Inside of the edge, or it is cut off.
    "&:focus-visible": {
      outline: `${vars.size.border.focus} solid ${border.focus.default}`,
      outlineOffset: `calc(-1 * ${vars.size.border.focus})`,
    },
  },
  "@media": {
    "(prefers-reduced-motion: reduce)": {
      animation: "none",
      "::backdrop": { animation: "none" },
    },
    // There are no shadows then.
    "(forced-colors: active)": { border: "1px solid CanvasText" },
  },
});

export const close = style({
  selectors: {
    // Stronger than the styles of the button.
    [`${content} &&`]: { position: "absolute", top: 18, insetInlineEnd: 18 },
  },
});

export const title = style({
  boxSizing: "border-box",
  margin: 0,
  color: text.neutral.default,
  fontFamily: "inherit",
  fontSize: titleFont.size,
  fontWeight: titleFont.weight,
  lineHeight: titleFont.lineHeight,
  letterSpacing: "inherit",
  selectors: {
    // Leaves room for that button.
    [`${content}:has(> ${close}) &`]: { paddingInlineEnd: vars.size.control.small },
  },
});

export const description = style({
  marginBlockStart: 8,
  color: text.neutral.subtle.default,
});

/** Next to each other as long as they fit. */
export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  gap: 12,
  marginBlockStart: space,
  selectors: { "&[hidden]": { display: "none" } },
});

globalStyle(`${actions} > *`, { flex: "1 1 7rem" });
