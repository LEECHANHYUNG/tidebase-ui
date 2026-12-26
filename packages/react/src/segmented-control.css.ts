import { style } from "@vanilla-extract/css";
import { visuallyHidden } from "./shared.css.ts";

/** Next to each other, all as wide as the widest. */
export const segments = style({
  position: "relative",
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: "minmax(0, 1fr)",
  gap: 8,
  minWidth: 0,
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

/** Nobody sees it. It takes the text styles of the page, so that no reset can tell it apart. */
export const input = style([
  visuallyHidden,
  {
    appearance: "none",
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
    letterSpacing: "inherit",
    selectors: { "&:disabled": { color: "inherit", opacity: 1 } },
  },
]);

/** The only one inside. Browsers give it some space, and most resets take that away. */
export const option = style({ padding: 0 });
