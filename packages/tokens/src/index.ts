import type { light, shared } from "./semantic.ts";
import { contract } from "./theme.css.ts";

/** Each token as a reference to its CSS variable. */
type References<Tokens> = {
  readonly [Name in keyof Tokens]: Tokens[Name] extends string
    ? `var(--${string})`
    : References<Tokens[Name]>;
};

/** Every public token. Load `tokens.css`, or the `styles.css` of a component package, too. */
export const vars: References<typeof light & typeof shared> = contract;
