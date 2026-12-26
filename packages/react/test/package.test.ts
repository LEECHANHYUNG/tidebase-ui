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
  for (const name of ["index", "experimental", "behaviors/index"]) {
    expect(files).toContain(`dist/${name}.js`);
    expect(files).toContain(`dist/${name}.d.ts`);
  }
  expect(files).toContain("dist/styles.css");
  expect(files.filter((name) => !name.startsWith("dist/")).sort()).toEqual([
    "LICENSE",
    "package.json",
  ]);
});
