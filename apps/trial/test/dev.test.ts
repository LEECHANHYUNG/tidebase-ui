import { describe } from "vitest";
import { checkChoices } from "./choices";
import { checkForms } from "./forms";
import { checkLists } from "./lists";
import { checkPages } from "./pages";
import { checkThemes } from "./themes";

// One after the other, because each of them starts a server.
describe("pages", () => checkPages("dev"));
describe("themes", () => checkThemes("dev"));
describe("forms", () => checkForms("dev"));
describe("choices", () => checkChoices("dev"));
describe("lists", () => checkLists("dev"));
