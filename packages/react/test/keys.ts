import { server } from "vitest/browser";

/**
 * Moves focus to the next element. On a Mac, Safari's Tab stops at text fields only and
 * skips buttons and links, unless the user changed a setting. Option+Tab is the key that
 * stops at everything. WebKit on other systems needs no such help.
 */
export const TAB =
  server.browser === "webkit" && server.platform === "darwin" ? "{Alt>}{Tab}{/Alt}" : "{Tab}";
export const SHIFT_TAB = `{Shift>}${TAB}{/Shift}`;
