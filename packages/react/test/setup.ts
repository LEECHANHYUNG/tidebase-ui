import { beforeEach } from "vitest";
import { commands } from "vitest/browser";
import "./commands.ts";

// Where `releaseMouse` puts the mouse: one pixel in the corner that is above everything else,
// so that nothing a test draws is ever under it. Outside of <body>, away from what tests read.
const rest = document.createElement("div");
rest.dataset.mouseRest = "";
rest.style.cssText =
  "position: fixed; top: 0; left: 0; width: 1px; height: 1px; z-index: 2147483647";
document.documentElement.append(rest);

// Test files share a page, and the mouse stays where the last click was. Whatever is drawn
// there next would look hovered, depending on which file ran before.
beforeEach(() => commands.releaseMouse());
