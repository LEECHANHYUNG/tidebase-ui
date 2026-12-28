import { expect, inject, test } from "vitest";
import { open, useBrowser } from "./open";

const url = inject("url");

/** Text that only the code of one part has. React itself has the word "menuitem", for one. */
const MARKS = {
  button: "button_root",
  iconButton: "icon-button_root",
  icon: "icon_root",
  menu: 'itemRole:"menuitem"',
  popup: "content-hidden",
  dialog: "dialog_content",
  toast: "toast_region",
};

useBrowser();

/** The parts in all the JavaScript that a browser loads for a page. */
async function partsOf(path: string) {
  const { page, problems, readScripts, settle, close } = await open(url + path);
  // Next.js could hold something back until someone does something.
  for (const button of await page
    .locator('main button:not(:disabled, [aria-disabled="true"])')
    .elementHandles()) {
    // The one that closes a banner goes away with it, and those in a dialog wait until it opens.
    if (!(await button.isVisible())) continue;
    await button.click();
    // A dialog would keep the next button from being pressed.
    if (await page.locator("dialog:modal").count()) await page.keyboard.press("Escape");
  }
  await settle();
  const code = await readScripts();
  expect(problems).toEqual([]);
  await close();
  return Object.entries(MARKS)
    .filter(([, mark]) => code.includes(mark))
    .map(([name]) => name);
}

// Both pages import the button from a file that also passes on the icon button, the menu and the toast.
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
  expect(await partsOf("/checks/examples")).toEqual(Object.keys(MARKS));
});
