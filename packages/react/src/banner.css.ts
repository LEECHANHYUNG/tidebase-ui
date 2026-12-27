import { vars } from "@tidebase-ui/tokens";
import { style, styleVariants } from "@vanilla-extract/css";
import { focusRing } from "./shared.css.ts";

const { bg, text } = vars.color;
const { body } = vars.font;

export const root = style([
  // The ring is for when another banner closes, and focus comes to this one.
  focusRing,
  {
    display: "flex",
    alignItems: "flex-start",
    gap: 8,
    boxSizing: "border-box",
    minWidth: 0,
    paddingBlock: 8,
    paddingInlineStart: 16,
    paddingInlineEnd: 8,
    borderRadius: vars.radius.card,
    // Invisible, except in high contrast mode, where it is all that shows the shape.
    outline: "1px solid transparent",
    outlineOffset: -1,
    color: text.neutral.default,
    fontFamily: vars.font.family,
    fontSize: body.size,
    fontWeight: body.weight,
    lineHeight: body.lineHeight,
    letterSpacing: "normal",
    textAlign: "start",
    selectors: {
      // The `display` above would win over the browser's own rule for `hidden`.
      "&[hidden]": { display: "none" },
    },
  },
]);

export const tones = styleVariants(
  { info: bg.info, success: bg.success, warning: bg.warning, danger: bg.danger },
  (background) => ({ backgroundColor: background.subtle.default }),
);

/** Everything but the button. Its first line is in the middle of the height of the button. */
export const message = style({
  position: "relative",
  display: "flex",
  flex: 1,
  gap: 10,
  boxSizing: "border-box",
  minWidth: 0,
  paddingBlock: `max(0px, (${vars.size.control.small} - 1lh) / 2)`,
});

/** As high as a line of the text, so that the icon is in the middle of the first one. */
export const mark = style({ display: "flex", alignItems: "center", height: "1lh" });

export const content = style({
  flex: 1,
  minWidth: 0,
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
});
