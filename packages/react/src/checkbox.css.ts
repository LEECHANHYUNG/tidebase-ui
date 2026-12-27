import { vars } from "@tidebase-ui/tokens";
import { style } from "@vanilla-extract/css";
import * as check from "./check.css.ts";

const { bg, border, text } = vars.color;
const { input, isOn, isOnNow } = check;

export const root = style([check.root, { width: vars.size.control.small }]);

export const box = style([
  check.drawing,
  check.ring,
  {
    insetInline: 0,
    marginInline: "auto",
    width: 28,
    height: 28,
    border: `${vars.size.border.input} solid ${border.neutral.default}`,
    borderRadius: 9,
    backgroundColor: bg.inset.default,
    color: text.onBold.default,
    transition: `background-color ${vars.duration.press}`,
    selectors: {
      [`${input}${isOn} + &`]: {
        borderColor: bg.brand.bold.default,
        backgroundColor: bg.brand.bold.default,
      },
      // Like text that cannot be changed: no background, and the color of text.
      [`${input}[data-readonly] + &`]: {
        borderColor: border.neutral.default,
        backgroundColor: "transparent",
        color: text.neutral.default,
      },
      [`${input}[data-invalid] + &`]: {
        borderWidth: vars.size.border.danger,
        borderColor: border.danger.default,
      },
      [`${input}[data-invalid]${isOnNow} + &`]: {
        backgroundColor: bg.danger.bold.default,
      },
      // A disabled <fieldset> reaches it through `:disabled` only.
      [`${input}:disabled + &`]: {
        borderColor: "transparent",
        backgroundColor: bg.disabled,
        color: text.disabled,
      },
    },
    "@media": {
      // The colors of the system replace all others, except for those that are named here.
      "(forced-colors: active)": {
        selectors: {
          [`${input}${isOnNow} + &`]: {
            borderColor: "SelectedItem",
            backgroundColor: "SelectedItem",
            color: "SelectedItemText",
          },
          // As long as the one for the red background, or that would win. The thicker border
          // needs a color of its own to be seen.
          [`${input}[data-invalid]${isOnNow} + &`]: {
            borderColor: "CanvasText",
            backgroundColor: "SelectedItem",
          },
          [`${input}:disabled + &`]: {
            borderColor: "GrayText",
            backgroundColor: "Canvas",
            color: "GrayText",
          },
        },
      },
    },
  },
]);

const mark = style({
  position: "absolute",
  inset: 0,
  display: "none",
  width: 20,
  height: 20,
  margin: "auto",
});

export const tick = style([
  mark,
  { selectors: { [`${input}:checked:not(:indeterminate) + ${box} > &`]: { display: "block" } } },
]);

export const dash = style([
  mark,
  { selectors: { [`${input}:indeterminate + ${box} > &`]: { display: "block" } } },
]);

export const group = style({
  display: "grid",
  // A long word in here would otherwise make the column wider than the screen.
  gridTemplateColumns: "minmax(0, 1fr)",
  minWidth: 0,
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

/** Never shows. A reset of the product may give every `<input>` a `display`. */
export const unseen = style([input, { display: "none" }]);
