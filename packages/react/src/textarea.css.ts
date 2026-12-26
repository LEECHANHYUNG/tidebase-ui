import { vars } from "@tidebase-ui/tokens";
import { style } from "@vanilla-extract/css";
import { box, edge } from "./text-control.css.ts";

export const root = style([
  box,
  {
    minHeight: vars.size.input,
    // With one row it is as high as a `TextField`.
    paddingBlock: `calc((${vars.size.input} - 1.5em) / 2 - ${edge})`,
    resize: "vertical",
    selectors: {
      // The `display` of the box would win over the browser's own rule for `hidden`.
      "&[hidden]": { display: "none" },
      "&:disabled": { resize: "none" },
    },
  },
]);
