import { vars } from "@tidebase-ui/tokens";
import { style } from "@vanilla-extract/css";
import * as check from "./check.css.ts";

const { bg, border, text } = vars.color;
const { input, isOn, isOnNow } = check;

const WIDTH = 52;
const THUMB = 22;
/** From the thumb to the edge of the track, at either end. */
const GAP = 5;

export const root = style([check.root, { width: WIDTH }]);

export const track = style([
  check.drawing,
  check.ring,
  {
    insetInline: 0,
    height: THUMB + 2 * GAP,
    border: `${vars.size.border.input} solid ${border.neutral.default}`,
    borderRadius: vars.radius.full,
    backgroundColor: bg.inset.default,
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
      },
    },
    "@media": {
      // The colors of the system replace all others, except for those that are named here.
      "(forced-colors: active)": {
        selectors: {
          [`${input}${isOnNow} + &`]: {
            borderColor: "SelectedItem",
            backgroundColor: "SelectedItem",
          },
          // As long as the one for the red background, or that would win. The thicker border
          // needs a color of its own to be seen.
          [`${input}[data-invalid]${isOnNow} + &`]: {
            borderColor: "CanvasText",
            backgroundColor: "SelectedItem",
          },
          [`${input}:disabled + &`]: { borderColor: "GrayText", backgroundColor: "Canvas" },
        },
      },
    },
  },
]);

/** Next to the track and not inside, where a thicker border would move it. */
export const thumb = style([
  check.drawing,
  {
    insetInlineStart: GAP,
    width: THUMB,
    height: THUMB,
    borderRadius: vars.radius.full,
    // As easy to see as the border around it.
    backgroundColor: border.neutral.default,
    color: bg.brand.bold.default,
    transition: `inset-inline-start ${vars.duration.press}, background-color ${vars.duration.press}`,
    selectors: {
      [`${input}${isOn} ~ &`]: {
        insetInlineStart: WIDTH - THUMB - GAP,
        backgroundColor: text.onBold.default,
      },
      [`${input}[data-invalid]${isOnNow} ~ &`]: { color: bg.danger.bold.default },
      [`${input}[data-readonly]${isOn}:not(:disabled) ~ &`]: {
        backgroundColor: bg.neutral.bold.default,
        color: text.onBold.default,
      },
      [`${input}:disabled ~ &`]: { backgroundColor: text.disabled, color: bg.disabled },
    },
    "@media": {
      "(prefers-reduced-motion: reduce)": { transition: "none" },
      "(forced-colors: active)": {
        backgroundColor: "CanvasText",
        color: "Canvas",
        selectors: {
          [`${input}${isOnNow} ~ &`]: {
            backgroundColor: "SelectedItemText",
            color: "SelectedItem",
          },
          [`${input}[data-invalid]${isOnNow} ~ &`]: { color: "SelectedItem" },
          [`${input}[data-readonly]${isOn}:not(:disabled) ~ &`]: {
            backgroundColor: "CanvasText",
            color: "Canvas",
          },
          [`${input}:disabled ~ &`]: { backgroundColor: "GrayText", color: "Canvas" },
        },
      },
    },
  },
]);

export const tick = style({
  position: "absolute",
  inset: 0,
  display: "none",
  width: 16,
  height: 16,
  margin: "auto",
  selectors: { [`${input}${isOn} ~ ${thumb} > &`]: { display: "block" } },
});
