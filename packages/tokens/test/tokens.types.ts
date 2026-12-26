/**
 * Names that do not exist, and names that would have to change later, must be type errors.
 * `pnpm typecheck` runs this file: an unused @ts-expect-error is itself an error.
 */

import { vars } from "@tidebase-ui/tokens";
import { colors } from "../src/semantic.ts";

export const real = [
  vars.color.bg.card.default,
  vars.color.text.neutral.subtle.default,
  vars.color.category[5].default,
  vars.font.amountTotal.size,
];

// @ts-expect-error There is no such meaning.
vars.color.text.purple;

// @ts-expect-error There is no such strength.
vars.color.bg.brand.loud;

// @ts-expect-error There is no such state.
vars.color.bg.brand.bold.focused;

// @ts-expect-error There are five categories.
vars.color.category[6];

// @ts-expect-error There is no such text style.
vars.font.headline;

// @ts-expect-error Raw values are not public.
vars.plum;

colors({ bg: { card: { default: "", hover: "" }, disabled: "" } });

// @ts-expect-error A state could not be added without renaming `bg.card`.
colors({ bg: { card: "" } });

// @ts-expect-error The CSS name of the resting state would change.
colors({ bg: { card: { default: { default: "", hover: "" } } } });

// @ts-expect-error The same, for another state.
colors({ bg: { card: { default: "", hover: { subtle: "" } } } });
