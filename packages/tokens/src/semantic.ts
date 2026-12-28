import { amber, blue, category, green, ink, mauve, plum, red, shadow, veil } from "./primitives.ts";

/** The same tokens with other values. */
type Same<Tokens> = {
  [Name in keyof Tokens]: Tokens[Name] extends string ? string : Same<Tokens[Name]>;
};

/** The words that end the name of a color. `default` is a color at rest. */
type State = "default" | "hover" | "pressed" | "selected" | "disabled";

type Colors<Tree> = {
  [Name in keyof Tree]: Name extends State
    ? string
    : Tree[Name] extends string
      ? never
      : Colors<Tree[Name]>;
};

/**
 * Checks that every color ends in a state, and that nothing comes after a state. A new
 * state then goes next to the ones that are there: `card: { default }` becomes
 * `card: { default, hover }`. Neither `vars.color.bg.card.default` nor
 * `--tide-color-bg-card` changes, so nothing breaks in a product.
 */
export const colors = <Tree extends Colors<Tree>>(tree: Tree): Tree => tree;

/**
 * Names follow ADR 0006: kind, place, meaning, strength, state. A strength of `default`
 * is left out, so `text.neutral.default` is neutral text at rest and
 * `text.neutral.subtle.default` is the quieter one.
 */
export const light = {
  color: colors({
    bg: {
      /** Behind the whole screen. */
      page: { default: mauve[940] },
      /** A card on the page. */
      card: { default: mauve[995] },
      /** What floats above everything else, such as a menu or a sheet. */
      raised: { default: mauve[995] },
      /** Over the page while a dialog or a sheet is open. The page shows through. */
      backdrop: { default: veil.onLight },
      /**
       * A text field, on a card or right on the page. Also what is set into a card: a small
       * box, the circle behind an icon.
       */
      inset: { default: mauve[955] },
      neutral: {
        /**
         * Behind a quiet neutral control. Also a chip that is not chosen, the empty part
         * of a bar, and the item of a menu that has focus.
         */
        subtle: { default: mauve[915], hover: mauve[890], pressed: mauve[865] },
        /** Behind a loud neutral control. */
        bold: { default: ink[270], hover: ink[315], pressed: ink[360] },
      },
      brand: {
        /** Behind a quiet control in the brand color. */
        subtle: { default: mauve[915], hover: mauve[890], pressed: mauve[865] },
        /** Behind the main action on a screen, and what is chosen. The full part of a bar. */
        bold: { default: plum[450], hover: plum[405], pressed: plum[360] },
      },
      success: {
        /** Behind a message that something went well. */
        subtle: { default: green[955] },
      },
      warning: {
        /** Behind a warning. */
        subtle: { default: amber[955] },
      },
      danger: {
        /** Behind an error, and a quiet action that destroys something. */
        subtle: { default: red[955], hover: red[930], pressed: red[905] },
        /** Behind a loud action that destroys something. */
        bold: { default: red[500], hover: red[455], pressed: red[410] },
      },
      info: {
        /** Behind a message that is good to know. */
        subtle: { default: blue[955] },
      },
      /** Behind a control that cannot be used now. */
      disabled: mauve[920],
    },
    text: {
      neutral: {
        /** Main text, on every background that is not bold. */
        default: ink[270],
        /** Text that matters less, such as a description or a placeholder. */
        subtle: { default: ink[460] },
      },
      /** Text in the brand color, also on a subtle brand background. */
      brand: { default: plum[450] },
      /** Income, and text about success, also on a subtle success background. */
      success: { default: green[440] },
      /** Text of a warning, also on a subtle warning background. */
      warning: { default: amber[470] },
      /** Text about an error or a loss, also on a subtle danger background. */
      danger: { default: red[500] },
      /** Text that is good to know, also on a subtle info background. */
      info: { default: blue[460] },
      /** Text on any bold background. */
      onBold: { default: ink[995] },
      /** Text of a control that cannot be used now. */
      disabled: ink[540],
    },
    icon: {
      /** On a category color. Too faint there for text. Other icons use the text colors. */
      onCategory: { default: category.iconOnLight },
    },
    border: {
      /** Around a text field. */
      neutral: { default: ink[580] },
      /** Around a text field with an error. */
      danger: { default: red[500] },
      /** The ring around whatever has keyboard focus. */
      focus: { default: plum[450] },
    },
    /** Tells categories apart in lists and charts. Only on a card: elsewhere some are too faint. */
    category: {
      1: { default: category.onLight[0] },
      2: { default: category.onLight[1] },
      3: { default: category.onLight[2] },
      4: { default: category.onLight[3] },
      5: { default: category.onLight[4] },
    },
  }),
  shadow: {
    /** Lifts a card or a button a little. */
    low: shadow.lowOnLight,
    /** For what floats: a menu, a sheet, the tabs at the bottom. */
    high: shadow.highOnLight,
  },
};

export const dark: Same<typeof light> = {
  color: {
    bg: {
      page: { default: mauve[170] },
      card: { default: mauve[245] },
      // Shadows hardly show in the dark, so what floats is lighter instead.
      raised: { default: mauve[300] },
      backdrop: { default: veil.onDark },
      inset: { default: mauve[300] },
      neutral: {
        subtle: { default: mauve[360], hover: mauve[385], pressed: mauve[410] },
        bold: { default: ink[955], hover: ink[910], pressed: ink[865] },
      },
      brand: {
        subtle: { default: mauve[360], hover: mauve[385], pressed: mauve[410] },
        bold: { default: plum[820], hover: plum[865], pressed: plum[910] },
      },
      success: { subtle: { default: green[330] } },
      warning: { subtle: { default: amber[330] } },
      danger: {
        subtle: { default: red[330], hover: red[355], pressed: red[380] },
        bold: { default: red[800], hover: red[845], pressed: red[890] },
      },
      info: { subtle: { default: blue[330] } },
      disabled: mauve[370],
    },
    text: {
      neutral: { default: ink[955], subtle: { default: ink[790] } },
      brand: { default: plum[820] },
      success: { default: green[840] },
      warning: { default: amber[840] },
      danger: { default: red[800] },
      info: { default: blue[820] },
      onBold: { default: ink[220] },
      disabled: ink[740],
    },
    icon: { onCategory: { default: category.iconOnDark } },
    border: {
      neutral: { default: ink[680] },
      danger: { default: red[800] },
      focus: { default: plum[820] },
    },
    category: {
      1: { default: category.onDark[0] },
      2: { default: category.onDark[1] },
      3: { default: category.onDark[2] },
      4: { default: category.onDark[3] },
      5: { default: category.onDark[4] },
    },
  },
  shadow: { low: shadow.lowOnDark, high: shadow.highOnDark },
};

/**
 * Tokens that are the same in every theme. Text is in `rem`, so it follows the text size
 * the user chose. Values marked "derived" are not in docs/design.
 */
export const shared = {
  font: {
    /** The product loads the font files. Without them the system font is used. */
    family: '"Pretendard Variable", Pretendard, system-ui, sans-serif',
    /** Small text: a description, a label below an icon. The line height is derived. */
    caption: { size: "0.875rem", weight: "400", lineHeight: "1.5" },
    /** Text to read. */
    body: { size: "1.0625rem", weight: "400", lineHeight: "1.5" },
    /** Text that stands out at the size of body text, such as on a button. */
    emphasis: { size: "1.0625rem", weight: "700", lineHeight: "1.5" },
    /** The title of a screen, a sheet or a dialog. The line height is derived. */
    title: { size: "1.5rem", weight: "700", lineHeight: "1.35" },
    /** An amount that is being typed. The line height is derived. */
    amountInput: { size: "2.25rem", weight: "700", lineHeight: "1.2" },
    /** The one amount a screen is about. The line height is derived. */
    amountTotal: { size: "2.625rem", weight: "700", lineHeight: "1.2" },
  },
  radius: {
    menuItem: "14px",
    input: "18px",
    menu: "22px",
    card: "26px",
    sheet: "32px",
    /** Fully round ends: buttons, badges, chips. */
    full: "9999px",
  },
  duration: {
    /** How fast a control answers a press. */
    press: "100ms",
    menu: "200ms",
    sheet: "300ms",
  },
  size: {
    /** The least height of a control. Text that needs more makes it grow. */
    control: { small: "44px", medium: "58px" },
    /** The least height of a text field. */
    input: "56px",
    /** The least height of the field for an amount. */
    amountInput: "84px",
    /** The least height of an item in a menu. */
    menuItem: "46px",
    /** The least height of a tab at the bottom of the screen. */
    bottomTab: "54px",
    progressBar: "18px",
    /** Derived from the pictures in docs/design. They grow with the text next to them. */
    icon: { small: "1rem", medium: "1.375rem" },
    /** How thick a border is. */
    border: { input: "1.5px", danger: "2.5px", focus: "3px" },
  },
  space: {
    /** From the start and end of a control to its text. */
    control: { small: "16px", medium: "24px" },
    /** From the edge of the screen to a card. */
    page: "16px",
    /** Inside a card. */
    card: "20px",
    /** Inside a menu, around its items. */
    menu: "8px",
    /** Between a control and its focus ring. */
    focus: "3px",
  },
};
