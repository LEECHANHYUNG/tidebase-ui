import { createGlobalTheme, createGlobalThemeContract } from "@vanilla-extract/css";
import { cssName } from "./css-name.ts";
import { dark, light, shared } from "./semantic.ts";

const themed = createGlobalThemeContract(light, cssName);
const fixed = createGlobalThemeContract(shared, cssName);

createGlobalTheme(":root", { ...fixed, ...themed }, { ...shared, ...light });
createGlobalTheme('[data-theme="dark"]', themed, dark);

export const contract = { ...fixed, ...themed };
