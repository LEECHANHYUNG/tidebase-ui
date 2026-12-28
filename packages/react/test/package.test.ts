import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bundle as bundleIn } from "@tidebase-ui/build/bundle";
import { packedFiles } from "@tidebase-ui/build/packed-files";
import { expect, test } from "vitest";

const cwd = join(import.meta.dirname, "..");
const bundle = (code: string) => bundleIn(cwd, code);

test("a product gets only the components it uses", async () => {
  const { js, css, files } = await bundle(`
    import { Button } from "@tidebase-ui/react";
    import { Menu, MenuContent } from "@tidebase-ui/react/experimental";
    console.log(Button);
  `);
  expect(js).toContain("button_root");
  expect(js).not.toContain("menuitem");
  expect(js).not.toContain("showPopover");
  expect(css).toBe("");
  // Add a file here only if the button itself has come to need it.
  expect(files).toEqual([
    "dist/announce.js",
    // What it says waits until the button can be seen.
    "dist/behaviors/drawn.js",
    "dist/button.css.js",
    "dist/button.js",
    "dist/join.js",
    "dist/messages.js",
    "dist/render.js",
    "dist/shared.css.js",
  ]);
});

test("a product pays for a language only when it uses it", async () => {
  const hangul = /[\uac00-\ud7a3]/;
  const english = await bundle(`
    import { Button, koMessages, MessagesProvider } from "@tidebase-ui/react";
    console.log(Button, MessagesProvider);
  `);
  expect(english.js).toContain("In progress");
  expect(english.js).not.toMatch(hangul);
  expect(english.files).not.toContain("dist/ko.js");
  const korean = await bundle(
    'import { koMessages } from "@tidebase-ui/react"; console.log(koMessages);',
  );
  expect(korean.js).toMatch(hangul);
});

test("warnings for development are left out", async () => {
  const { js } = await bundle('import { Button } from "@tidebase-ui/react"; console.log(Button);');
  expect(js).not.toContain("does not pass on");
  expect(js).not.toContain("data-tide-render");
  const field = await bundle(
    'import { Field, TextField } from "@tidebase-ui/react"; console.log(Field, TextField);',
  );
  expect(field.js).toContain("aria-invalid");
  for (const warning of [
    "no name for screen readers",
    "several controls",
    "is not connected",
    "has no effect",
  ]) {
    expect(field.js).not.toContain(warning);
  }
  const list = await bundle(
    'import { Badge, ListItem } from "@tidebase-ui/react"; console.log(Badge, ListItem);',
  );
  expect(list.js).toContain("data-income");
  expect(list.js).not.toContain("console.error");
  for (const [name, warning] of [
    ["badge", "it has no text"],
    ["list-item", "cannot show the amount"],
    ["list-item", "which is not a number"],
    ["list-item", "nobody can tell"],
  ] as const) {
    expect(readFileSync(join(cwd, `dist/${name}.js`), "utf8")).toContain(warning);
    expect(list.js).not.toContain(warning);
  }
  const states = await bundle(`
    import { Banner, EmptyState, ProgressBar, Skeleton, SkeletonGroup } from "@tidebase-ui/react";
    console.log(Banner, EmptyState, ProgressBar, Skeleton, SkeletonGroup);
  `);
  expect(states.js).toContain("data-tide-loading");
  expect(states.js).not.toContain("console.error");
  for (const [name, warning] of [
    ["banner", "it has no text"],
    ["empty-state", "it has no title"],
    ["progress-bar", "it has no name"],
    ["progress-bar", "so the bar is empty"],
    ["skeleton", "nothing around it says"],
  ] as const) {
    expect(readFileSync(join(cwd, `dist/${name}.js`), "utf8")).toContain(warning);
    expect(states.js).not.toContain(warning);
  }
});

/** What a behavior says when a connection is missing. */
const WARNINGS = {
  "create-selection": [
    "no name for screen readers",
    "part is not on the page",
    "more than one item has the value",
    "no item has the value",
    "has to be a <button>",
    "a tab has to be",
    "the `keys` of its items are",
  ],
  "create-tab-panels": ["no panel has the value", "more than one panel has", "more than one list"],
  "create-roving-focus": ["was not called", "more than one element at the same time"],
  "create-popup": [
    "its trigger has no name for screen readers",
    "nothing opens it",
    "opened and closed without",
    "that is not an item",
    "it has no name for screen readers",
    "it has no description",
    "no button that only closes it",
    "nobody can see it",
  ],
};

test("warnings of the behaviors are left out, with React and without", async () => {
  for (const [name, texts] of Object.entries(WARNINGS)) {
    const written = readFileSync(join(cwd, `dist/behaviors/${name}.js`), "utf8");
    // Or else nothing below would show anything.
    for (const text of texts) expect(written).toContain(text);
  }
  const without = `
    import * as all from "@tidebase-ui/react/experimental/behaviors";
    console.log(all);
  `;
  const withReact = `
    import { FilterChips, SegmentedControl, Tabs, TabsTab } from "@tidebase-ui/react";
    console.log(FilterChips, SegmentedControl, Tabs, TabsTab);
  `;
  const menu = `
    import { Menu, MenuContent, MenuItem } from "@tidebase-ui/react/experimental";
    console.log(Menu, MenuContent, MenuItem);
  `;
  const dialog = `
    import { Dialog, DialogContent } from "@tidebase-ui/react/experimental";
    console.log(Dialog, DialogContent);
  `;
  for (const [code, sign] of [
    [without, "aria-checked"],
    [withReact, "aria-checked"],
    [menu, "menuitem"],
    [dialog, "alertdialog"],
  ] as const) {
    const { js } = await bundle(code);
    expect(js).toContain(sign);
    expect(js).not.toContain("console.error");
    for (const text of Object.values(WARNINGS).flat()) expect(js).not.toContain(text);
  }
});

test("the behaviors come without React, and the way to React has an address of its own", async () => {
  const plain = await bundle(
    'import * as all from "@tidebase-ui/react/experimental/behaviors"; console.log(all);',
  );
  expect(plain.js).toContain("showPopover");
  expect(plain.js).not.toMatch(/from "react/);
  const react = await bundle(`
    import { createReactParts } from "@tidebase-ui/react/experimental/behaviors/react";
    console.log(createReactParts);
  `);
  expect(react.js).toMatch(/from "react"/);
  expect(react.files).toEqual(["dist/create-react-parts.js"]);
});

test("things to choose bring neither the menu nor its popup", async () => {
  const { files } = await bundle(`
    import { SegmentedControl } from "@tidebase-ui/react";
    console.log(SegmentedControl);
  `);
  expect(files).toContain("dist/behaviors/create-selection.js");
  for (const name of ["menu", "filter-chips", "button", "behaviors/create-popup"])
    expect(files).not.toContain(`dist/${name}.js`);
});

test("a field for text brings neither the button nor the field for several lines", async () => {
  const { files } = await bundle(`
    import { Field, TextField } from "@tidebase-ui/react";
    console.log(Field, TextField);
  `);
  expect(files).toContain("dist/text-field.js");
  for (const name of ["button", "render", "textarea"])
    expect(files).not.toContain(`dist/${name}.js`);
});

test("class names do not stay behind when their component is not used", async () => {
  const { js } = await bundle('import { Button } from "@tidebase-ui/react"; console.log("mine");');
  expect(js).toBe('console.log("mine");');
});

test("styles.css survives the build of a product", async () => {
  const { css } = await bundle('import "@tidebase-ui/react/styles.css";');
  expect(css).toContain(".button_root");
  expect(css).toContain("--tide-color-bg-brand-bold:");
});

test("every rule is in the tidebase layer", () => {
  const css = readFileSync(new URL("../dist/styles.css", import.meta.url), "utf8");
  let depth = 0;
  const outside = css.split("\n").filter((line) => {
    const isOutside = depth === 0 && line !== "" && line !== "@layer tidebase {";
    depth += line.split("{").length - line.split("}").length;
    return isOutside;
  });
  expect(outside).toEqual([]);
  expect(depth).toBe(0);
});

test("it can be packed, with the code, types and CSS of every public path", () => {
  const files = packedFiles(cwd);
  for (const name of ["index", "experimental", "behaviors/index", "behaviors/react"]) {
    expect(files).toContain(`dist/${name}.js`);
    expect(files).toContain(`dist/${name}.d.ts`);
  }
  expect(files).toContain("dist/styles.css");
  expect(files.filter((name) => !name.startsWith("dist/")).sort()).toEqual([
    "LICENSE",
    "package.json",
  ]);
});
