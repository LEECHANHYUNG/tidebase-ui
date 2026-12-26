import { ink, mauve, plum, red, shadow } from "./primitives.ts";

/** The same tokens with other values. */
type Same<Tokens> = {
  [Name in keyof Tokens]: Tokens[Name] extends string ? string : Same<Tokens[Name]>;
};

/**
 * Names follow ADR 0006: kind, place, meaning, strength, state. A strength that also has
 * states keeps its resting value under `default`, which the CSS name leaves out.
 */
export const light = {
  color: {
    bg: {
      neutral: {
        /** Behind a quiet neutral control. */
        subtle: { default: mauve[915], hover: mauve[890], pressed: mauve[865] },
        /** Behind a loud neutral control. */
        bold: { default: ink[270], hover: ink[315], pressed: ink[360] },
      },
      brand: {
        /** Behind a quiet control in the brand color. */
        subtle: { default: mauve[915], hover: mauve[890], pressed: mauve[865] },
        /** Behind the main action on a screen. */
        bold: { default: plum[450], hover: plum[405], pressed: plum[360] },
      },
      danger: {
        /** Behind a quiet action that destroys something. */
        subtle: { default: red[955], hover: red[930], pressed: red[905] },
        /** Behind a loud action that destroys something. */
        bold: { default: red[500], hover: red[455], pressed: red[410] },
      },
      /** Behind a control that cannot be used now. */
      disabled: mauve[920],
    },
    text: {
      /** Main text, also on a subtle neutral background. */
      neutral: { default: ink[270] },
      /** Text in the brand color, also on a subtle brand background. */
      brand: { default: plum[450] },
      /** Text about an error or a loss, also on a subtle danger background. */
      danger: { default: red[500] },
      /** Text on any bold background. */
      onBold: ink[995],
      /** Text of a control that cannot be used now. */
      disabled: ink[540],
    },
    border: {
      /** The ring around whatever has keyboard focus. */
      focus: plum[450],
    },
  },
  shadow: {
    /** Lifts a card or a button a little. */
    low: shadow.lowOnLight,
  },
};

export const dark: Same<typeof light> = {
  color: {
    bg: {
      neutral: {
        subtle: { default: mauve[360], hover: mauve[385], pressed: mauve[410] },
        bold: { default: ink[955], hover: ink[910], pressed: ink[865] },
      },
      brand: {
        subtle: { default: mauve[360], hover: mauve[385], pressed: mauve[410] },
        bold: { default: plum[820], hover: plum[865], pressed: plum[910] },
      },
      danger: {
        subtle: { default: red[330], hover: red[355], pressed: red[380] },
        bold: { default: red[800], hover: red[845], pressed: red[890] },
      },
      disabled: mauve[370],
    },
    text: {
      neutral: { default: ink[955] },
      brand: { default: plum[820] },
      danger: { default: red[800] },
      onBold: ink[220],
      disabled: ink[740],
    },
    border: { focus: plum[820] },
  },
  shadow: { low: shadow.lowOnDark },
};

/** Tokens that are the same in every theme. */
export const shared = {
  font: {
    /** The product loads the font files. Without them the system font is used. */
    family: '"Pretendard Variable", Pretendard, system-ui, sans-serif',
    /** Text that stands out at the size of body text, such as on a button. */
    emphasis: { size: "1.0625rem", weight: "700", lineHeight: "1.5" },
  },
  radius: {
    /** Fully round ends. */
    full: "9999px",
  },
  duration: {
    /** How fast a control answers a press. */
    press: "100ms",
  },
  size: {
    /** The least height of a control. Text that needs more makes it grow. */
    control: { small: "44px", medium: "58px" },
  },
  space: {
    /** From the start and end of a control to its text. */
    control: { small: "16px", medium: "24px" },
  },
};
