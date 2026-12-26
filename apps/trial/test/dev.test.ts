import { describe } from "vitest";
import { checkPages } from "./pages";
import { checkThemes } from "./themes";

// One after the other, because each of them starts a server.
describe("pages", () => checkPages("dev"));
describe("themes", () => checkThemes("dev"));
