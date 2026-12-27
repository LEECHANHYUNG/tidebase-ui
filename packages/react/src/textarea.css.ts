import { style } from "@vanilla-extract/css";
import { box } from "./text-control.css.ts";

export const root = style([
  box,
  {
    resize: "vertical",
    selectors: {
      // The `display` of the box would win over the browser's own rule for `hidden`.
      "&[hidden]": { display: "none" },
      "&:disabled": { resize: "none" },
    },
  },
]);
