import { vars } from "@tidebase-ui/tokens";
import { keyframes, style, styleVariants } from "@vanilla-extract/css";

const { bg } = vars.color;

const fade = keyframes({ "50%": { opacity: 0.6 } });

const root = style({
  display: "block",
  boxSizing: "border-box",
  maxWidth: "100%",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

const shape = {
  backgroundColor: bg.neutral.subtle.default,
  // Invisible, except in high contrast mode, where it is all that shows the shape.
  outline: "1px solid transparent",
  outlineOffset: -1,
  animation: `${fade} 2s ease-in-out infinite`,
} as const;
const still = "(prefers-reduced-motion: reduce)";

export const variants = styleVariants({
  // As high as a line of the text that will be here. What shows is as high as its letters.
  text: [
    root,
    {
      position: "relative",
      height: "1lh",
      "::before": {
        ...shape,
        content: '""',
        position: "absolute",
        insetInline: 0,
        insetBlock: "calc((1lh - 0.8em) / 2)",
        borderRadius: vars.radius.full,
      },
      "@media": { [still]: { "::before": { animation: "none" } } },
    },
  ],
  box: [
    root,
    {
      ...shape,
      height: 80,
      borderRadius: vars.radius.input,
      "@media": { [still]: { animation: "none" } },
    },
  ],
});

export const group = style({ position: "relative" });
