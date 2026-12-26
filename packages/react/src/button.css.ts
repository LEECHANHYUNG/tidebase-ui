import { vars } from "@tidebase-ui/tokens";
import { keyframes, style, styleVariants } from "@vanilla-extract/css";
import { focusRing } from "./shared.css.ts";

const { bg, text } = vars.color;
const { emphasis } = vars.font;

export const root = style([
  focusRing,
  {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    // Lets a word that is wider than the screen break instead of sticking out.
    maxWidth: "100%",
    margin: 0,
    paddingBlock: 8,
    // Invisible, except in high contrast mode, where it is all that shows the shape.
    border: "1px solid transparent",
    borderRadius: vars.radius.full,
    fontFamily: vars.font.family,
    fontSize: emphasis.size,
    fontWeight: emphasis.weight,
    lineHeight: emphasis.lineHeight,
    textAlign: "center",
    textDecoration: "none",
    appearance: "none",
    cursor: "pointer",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTapHighlightColor: "transparent",
    touchAction: "manipulation",
    transition: `background-color ${vars.duration.press}`,
    selectors: {
      // The `display` above would win over the browser's own rule for `hidden`.
      "&[hidden]": { display: "none" },
      "&[data-pending]": { cursor: "progress" },
      // A disabled <fieldset> reaches the button through `:disabled` only.
      "&:is([data-disabled], :disabled)": {
        backgroundColor: bg.disabled,
        boxShadow: "none",
        color: text.disabled,
        cursor: "default",
      },
    },
    "@media": {
      "(forced-colors: active)": {
        selectors: {
          "&:is([data-disabled], :disabled)": { borderColor: "GrayText", color: "GrayText" },
        },
      },
    },
  },
]);

export const size = styleVariants({
  small: { minHeight: vars.size.control.small, paddingInline: vars.space.control.small },
  medium: { minHeight: vars.size.control.medium, paddingInline: vars.space.control.medium },
});

const canPress = ":not([data-disabled], [data-pending], :disabled)";

function look(background: typeof bg.brand.bold, color: string) {
  return {
    backgroundColor: background.default,
    color,
    selectors: { [`&:active${canPress}`]: { backgroundColor: background.pressed } },
    "@media": {
      // A finger has no hover: the color would stay on after the tap.
      "(hover: hover) and (pointer: fine)": {
        selectors: { [`&:hover:not(:active)${canPress}`]: { backgroundColor: background.hover } },
      },
    },
  };
}

const bold = styleVariants({ neutral: bg.neutral, brand: bg.brand, danger: bg.danger }, (it) => [
  look(it.bold, text.onBold.default),
  { boxShadow: vars.shadow.low },
]);

const subtle = styleVariants({
  neutral: look(bg.neutral.subtle, text.neutral.default),
  brand: look(bg.brand.subtle, text.brand.default),
  danger: look(bg.neutral.subtle, text.danger.default),
});

export const looks = { bold, subtle };

export const label = style({
  minWidth: 0,
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "break-word",
  selectors: {
    // Still there for screen readers, and it keeps the width of the button.
    [`${root}[data-pending] > &`]: { opacity: 0 },
  },
});

const turn = keyframes({ to: { rotate: "1turn" } });
const fade = keyframes({ "50%": { opacity: 0.4 } });

export const spinner = style({
  position: "absolute",
  inset: 0,
  width: "1.4em",
  height: "1.4em",
  margin: "auto",
  animation: `${turn} 800ms linear infinite`,
  "@media": {
    "(prefers-reduced-motion: reduce)": { animation: `${fade} 2s ease-in-out infinite` },
  },
});
