import { expect, inject, test } from "vitest";
import { open, useBrowser } from "./open";

const url = inject("url");

/** Text that only the code of one part has. React itself has the word "menuitem", for one. */
const MARKS = {
  button: "button_root",
  iconButton: "icon-button_root",
  icon: "icon_root",
  menu: 'itemRole:"menuitem"',
  popup: "showPopover",
};

useBrowser();

/** The parts in all the JavaScript that a browser loads for a page. */
async function partsOf(path: string) {
  const { page, problems, readScripts, close } = await open(url + path);
  // Next.js could hold something back until someone does something.
  for (const button of await page
    .locator('main button:not(:disabled, [aria-disabled="true"])')
    .elementHandles()) {
    // The one that closes a banner goes away with it.
    if (await button.evaluate((it) => it.isConnected)) await button.click();
  }
  await page.waitForLoadState("networkidle");
  const code = await readScripts();
  expect(problems).toEqual([]);
  await close();
  return Object.entries(MARKS)
    .filter(([, mark]) => code.includes(mark))
    .map(([name]) => name);
}

// Both pages import the button from a file that also passes on the icon button and the menu.
test.each(["/checks/unused/server", "/checks/unused/client"])(
  "%s loads the button and nothing else",
  async (path) => {
    expect(await partsOf(path)).toEqual(["button"]);
  },
);

test("/checks/menu, from the same file, loads the menu and not the button", async () => {
  expect(await partsOf("/checks/menu")).toEqual(["menu", "popup"]);
});

test("every mark is found on a page that uses its part", async () => {
  expect(await partsOf("/checks/examples")).toEqual(["button", "iconButton", "icon"]);
});
