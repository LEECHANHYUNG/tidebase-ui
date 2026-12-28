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

// One after the other, because each of them starts a server.
describe("pages", () => checkPages("dev"));
describe("themes", () => checkThemes("dev"));
describe("forms", () => checkForms("dev"));
describe("amounts", () => checkAmounts("dev"));
describe("checks", () => checkChecks("dev"));
describe("choices", () => checkChoices("dev"));
describe("lists", () => checkLists("dev"));
describe("menus", () => checkMenus("dev"));
describe("dialogs", () => checkDialogs("dev"));
describe("tabs", () => checkTabs("dev"));
describe("toasts", () => checkToasts("dev"));
describe("statuses", () => checkStatuses("dev"));
