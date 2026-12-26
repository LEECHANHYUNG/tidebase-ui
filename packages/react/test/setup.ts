import { beforeEach } from "vitest";
import { commands } from "vitest/browser";
import "./commands.ts";

// Test files share a page, and the mouse stays where the last click was. Whatever is drawn
// there next would look hovered, depending on which file ran before.
beforeEach(() => commands.releaseMouse());
