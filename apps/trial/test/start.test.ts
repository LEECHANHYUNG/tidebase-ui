import { describe } from "vitest";
import { checkPages } from "./pages";
import { checkThemes } from "./themes";

// Checks the last `next build`.
describe("pages", () => checkPages("start"));
describe("themes", () => checkThemes("start"));
