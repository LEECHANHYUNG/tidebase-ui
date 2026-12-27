import { globalStyle, style } from "@vanilla-extract/css";

/** On the page while its theme changes. */
export const still = style({});

const everything = `:is(${still}, ${still} *)`;

// Colors that fade while the text on them changes at once cannot be read for a moment.
globalStyle(`${everything}, ${everything}::before, ${everything}::after`, {
  transition: "none !important",
});
