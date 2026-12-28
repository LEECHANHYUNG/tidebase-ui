/** WCAG 2.2 AA for text, and for large text, borders, icons and parts of a chart. */
const TEXT = 4.5;
const SHAPE = 3;

const withStates = (name: string) => [name, `${name}.hover`, `${name}.pressed`];

/** What a component or a text field can lie on. */
const surfaces = ["bg.page", "bg.card", "bg.raised", "bg.inset"];
/** What a banner or a badge has behind its text. */
const messages = ["bg.success.subtle", "bg.warning.subtle", "bg.danger.subtle", "bg.info.subtle"];

/**
 * Everything that each color is put on, and the contrast it needs there. Every color for
 * text, icons, borders and categories has to be here or in `exempt`, or a test fails.
 */
export const pairs: Record<string, { least: number; on: string[] }> = {
  "text.neutral": {
    least: TEXT,
    on: [...surfaces, ...messages, ...withStates("bg.neutral.subtle")],
  },
  // On neutral.subtle it is the description in a row of a list, also while that is pressed.
  "text.neutral.subtle": { least: TEXT, on: [...surfaces, ...withStates("bg.neutral.subtle")] },
  "text.brand": {
    least: TEXT,
    on: ["bg.page", "bg.card", "bg.raised", ...withStates("bg.brand.subtle")],
  },
  "text.success": {
    least: TEXT,
    // On neutral.subtle it is the description of an income in a list.
    on: [
      "bg.page",
      "bg.card",
      "bg.raised",
      "bg.success.subtle",
      ...withStates("bg.neutral.subtle"),
    ],
  },
  "text.warning": { least: TEXT, on: ["bg.page", "bg.card", "bg.raised", "bg.warning.subtle"] },
  "text.danger": {
    least: TEXT,
    // On neutral.subtle it is a delete action in a menu, while that item has focus.
    on: ["bg.page", "bg.card", "bg.raised", "bg.neutral.subtle", ...withStates("bg.danger.subtle")],
  },
  "text.info": { least: TEXT, on: ["bg.page", "bg.card", "bg.raised", "bg.info.subtle"] },
  "text.onBold": {
    least: TEXT,
    on: ["neutral", "brand", "danger"].flatMap((it) => withStates(`bg.${it}.bold`)),
  },
  "icon.onCategory": { least: SHAPE, on: [1, 2, 3, 4, 5].map((it) => `category.${it}`) },
  "border.neutral": { least: SHAPE, on: surfaces },
  "border.danger": { least: SHAPE, on: surfaces },
  // On the others it is around the button that closes a banner.
  "border.focus": { least: SHAPE, on: [...surfaces, ...messages] },
  "category.1": { least: SHAPE, on: ["bg.card"] },
  "category.2": { least: SHAPE, on: ["bg.card"] },
  "category.3": { least: SHAPE, on: ["bg.card"] },
  "category.4": { least: SHAPE, on: ["bg.card"] },
  "category.5": { least: SHAPE, on: ["bg.card"] },
  // The full part of a bar next to its empty part, and a checkbox or a switch that is on.
  "bg.brand.bold": { least: SHAPE, on: ["bg.neutral.subtle", ...surfaces] },
  "bg.danger.bold": { least: SHAPE, on: surfaces },
};

/** Colors that WCAG asks nothing of, and why. */
export const exempt: Record<string, string> = {
  "text.disabled": "WCAG 1.4.3 leaves out controls that cannot be used.",
  "bg.disabled": "Only text.disabled lies on it.",
  "bg.backdrop": "Nothing lies on it but a dialog, which has a background of its own.",
};
