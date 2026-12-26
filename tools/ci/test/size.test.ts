import { afterEach, beforeEach, expect, test } from "vitest";
import { formatSizes, measurePackage } from "../src/size.ts";
import { createWorkspace, type Workspace } from "./workspace.ts";

const folder = "packages/react";
let workspace: Workspace;

/** A built package with the real public addresses of @tidebase-ui/react. */
beforeEach(() => {
  workspace = createWorkspace();
  const files = {
    "index.js": 'export { Button } from "./button.js";',
    "experimental.js": 'export { Menu, MenuItem } from "./menu.js";',
    "button.js": 'import { useId } from "react"; export const Button = () => [useId(), "button"];',
    "menu.js": 'export const Menu = () => "menu"; export const MenuItem = () => "item";',
    "styles.css": ".button { color: inherit; }",
  };
  for (const [name, code] of Object.entries(files)) workspace.write(`${folder}/dist/${name}`, code);
});
afterEach(() => workspace.dispose());

const measure = () => measurePackage(workspace.path(folder));
const names = async () => (await measure()).map(({ name }) => name);

test("one row for each component with all of its parts, and one for the CSS", async () => {
  expect(await names()).toEqual(["Button", "Menu, MenuItem", "styles.css"]);
});

test("a new component gets a row on its own", async () => {
  workspace.edit(`${folder}/dist/index.js`, (code) => `${code} export { Card } from "./card.js";`);
  workspace.write(`${folder}/dist/card.js`, 'export const Card = () => "card";');
  expect(await names()).toEqual(["Button", "Card", "Menu, MenuItem", "styles.css"]);
});

test("only the size of the component that grew changes, and React does not count", async () => {
  const before = await measure();
  workspace.edit(
    `${folder}/dist/button.js`,
    (code) => `${code} Button.text = "${"0123456789".repeat(100)}";`,
  );
  const after = await measure();
  expect(after[0]!.minified - before[0]!.minified).toBeGreaterThan(1000);
  expect(after.slice(1)).toEqual(before.slice(1));
  expect(before[0]!.minified).toBeLessThan(200);
  expect(formatSizes(after)).toMatch(/\| `Button` \| 1\.\d\d kB \| 0\.\d\d kB \|/);
});

test.each([
  ["a file is missing", "menu.js", undefined],
  ["a component is missing", "menu.js", "export const Menu = 1;"],
  ["the CSS is empty", "styles.css", ""],
  ["a public file exports nothing", "index.js", ""],
  ["a public file hides where a component comes from", "index.js", 'export * from "./button.js";'],
])("it fails when %s", async (_name, file, content) => {
  if (content === undefined) workspace.remove(`${folder}/dist/${file}`);
  else workspace.write(`${folder}/dist/${file}`, content);
  await expect(measure()).rejects.toThrow();
});
