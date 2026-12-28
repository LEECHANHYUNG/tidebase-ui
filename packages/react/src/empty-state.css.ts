import { vars } from "@tidebase-ui/tokens";
import { style } from "@vanilla-extract/css";

const { bg, text } = vars.color;
const { body, emphasis } = vars.font;

/** A component that draws nothing leaves its box empty, and the box would still take room. */
const goneWhenEmpty = { selectors: { "&:empty": { display: "none" } } } as const;

export const root = style({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  boxSizing: "border-box",
  minWidth: 0,
  paddingBlock: 24,
  color: text.neutral.default,
  fontFamily: vars.font.family,
  fontSize: body.size,
  fontWeight: body.weight,
  lineHeight: body.lineHeight,
  letterSpacing: "normal",
  textAlign: "center",
  // Korean breaks between words only, and a word that is too long still fits.
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
  selectors: {
    // The `display` above would win over the browser's own rule for `hidden`.
    "&[hidden]": { display: "none" },
  },
});

/** The circle behind the icon. It grows with the icon. */
export const circle = style({
  display: "grid",
  placeItems: "center",
  width: "3.5rem",
  height: "3.5rem",
  marginBlockEnd: 12,
  borderRadius: vars.radius.full,
  backgroundColor: bg.neutral.subtle.default,
  color: text.neutral.default,
});

export const title = style({
  maxWidth: "100%",
  margin: 0,
  color: "inherit",
  fontFamily: "inherit",
  fontSize: emphasis.size,
  fontWeight: emphasis.weight,
  lineHeight: emphasis.lineHeight,
  letterSpacing: "inherit",
});

export const description = style({
  ...goneWhenEmpty,
  maxWidth: "100%",
  marginBlockStart: 4,
  color: text.neutral.subtle.default,
});

export const action = style({
  display: "flex",
  flexWrap: "wrap",
  justifyContent: "center",
  gap: 12,
  maxWidth: "100%",
  marginBlockStart: 20,
  ...goneWhenEmpty,
});
