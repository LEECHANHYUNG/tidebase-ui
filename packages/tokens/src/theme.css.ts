import {
  assignVars,
  createGlobalTheme,
  createGlobalThemeContract,
  globalStyle,
} from "@vanilla-extract/css";
import { cssName } from "./css-name.ts";
import { dark, light, shared } from "./semantic.ts";

const themed = createGlobalThemeContract(light, cssName);
const fixed = createGlobalThemeContract(shared, cssName);

// `color-scheme` is what scroll bars, form controls and popovers go by.
const inLight = { colorScheme: "light", vars: assignVars(themed, light) };
const inDark = { colorScheme: "dark", vars: assignVars(themed, dark) };

createGlobalTheme(":root", fixed, shared);

// A part of the page can have a theme of its own, inside a part with another one. So
// each theme sets every value, instead of only what differs from the page around it.
globalStyle(':root, [data-theme="light"], [data-theme="system"]', inLight);
globalStyle('[data-theme="dark"]', inDark);
globalStyle('[data-theme="system"]', { "@media": { "(prefers-color-scheme: dark)": inDark } });

export const contract = { ...fixed, ...themed };
