import { describe } from "vitest";
import { checkAmounts } from "./amounts";
import { checkChecks } from "./checks";
import { checkChoices } from "./choices";
import { checkDialogs } from "./dialogs";
import { checkForms } from "./forms";
import { checkLists } from "./lists";
import { checkMenus } from "./menus";
import { checkPages } from "./pages";
import { checkStatuses } from "./statuses";
import { checkTabs } from "./tabs";
import { checkThemes } from "./themes";
import { checkToasts } from "./toasts";

// Checks the last `next build`.
describe("pages", () => checkPages("start"));
describe("themes", () => checkThemes("start"));
describe("forms", () => checkForms("start"));
describe("amounts", () => checkAmounts("start"));
describe("checks", () => checkChecks("start"));
describe("choices", () => checkChoices("start"));
describe("lists", () => checkLists("start"));
describe("menus", () => checkMenus("start"));
describe("dialogs", () => checkDialogs("start"));
describe("tabs", () => checkTabs("start"));
describe("toasts", () => checkToasts("start"));
describe("statuses", () => checkStatuses("start"));
