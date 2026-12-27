import { describe } from "vitest";
import { checkChoices } from "./choices";
import { checkForms } from "./forms";
import { checkLists } from "./lists";
import { checkPages } from "./pages";
import { checkThemes } from "./themes";

// Checks the last `next build`.
describe("pages", () => checkPages("start"));
describe("themes", () => checkThemes("start"));
describe("forms", () => checkForms("start"));
describe("choices", () => checkChoices("start"));
describe("lists", () => checkLists("start"));
