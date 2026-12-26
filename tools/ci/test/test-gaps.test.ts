import { cpSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { findTestGaps } from "./test-gaps.ts";
import { createWorkspace, repository, type Workspace } from "./workspace.ts";

test("every test of this repository runs, in every browser it is meant for", () => {
  expect(findTestGaps(repository)).toEqual([]);
});

test("visual tests run where this file says they do", () => {
  const { scripts } = JSON.parse(readFileSync(join(repository, "package.json"), "utf8")) as {
    scripts: Record<string, string>;
  };
  expect(scripts["test:visual"]).toMatch(/ --filter=\.\/packages\/\*$/);
});

describe("in a copy", () => {
  const folder = "packages/react";
  let workspace: Workspace;

  beforeEach(() => {
    workspace = createWorkspace();
    workspace.install(folder);
    for (const name of ["vitest.config.ts", "vitest.visual.config.ts"]) {
      cpSync(join(repository, folder, name), workspace.path(`${folder}/${name}`));
    }
    for (const name of [
      "button.browser.test.tsx",
      "button.visual.test.tsx",
      "position.test.ts",
      "keys.ts",
    ]) {
      workspace.write(`${folder}/test/${name}`, "");
    }
  });
  afterEach(() => workspace.dispose());

  const setScript = (name: string, script?: string) =>
    workspace.edit(`${folder}/package.json`, (text) => {
      const manifest = JSON.parse(text) as { scripts: Record<string, string> };
      return JSON.stringify({ ...manifest, scripts: { ...manifest.scripts, [name]: script } });
    });

  test("tests with the right names leave no gap, and neither do their helpers", () => {
    expect(findTestGaps(workspace.root)).toEqual([]);
  });

  test("a test with a name that Vitest does not look for never runs", () => {
    const files = [
      "src/slider.browser.test.tsx",
      "test/Dialog.Test.tsx",
      "test/button.browser.spec.tsx",
      "test/card.browser.tests.tsx",
      "test/checkbox.test.tsx",
      "test/checkbox.visual.spec.tsx",
      "test/checkbox.visual.tests.tsx",
      "test/checkbox.visuals.test.tsx",
      "test/input.test.browser.tsx",
      "test/switch_test.ts",
      "test/체크박스.test.tsx",
    ].map((file) => `${folder}/${file}`);
    for (const file of files) workspace.write(file, "");
    expect(findTestGaps(workspace.root).sort()).toEqual(
      files.map((file) => `${file} is a test that never runs`),
    );
  });

  test.each([
    ["typecheck", 'has no "typecheck" script'],
    ["test", 'has tests but no "test" script'],
    ["test:firefox", 'has browser tests but no "test:firefox" script'],
    ["test:webkit", 'has browser tests but no "test:webkit" script'],
    ["test:visual", 'has visual tests but no "test:visual" script'],
  ])("a missing %s script is noticed", (name, gap) => {
    setScript(name);
    expect(findTestGaps(workspace.root)).toEqual([`${folder} ${gap}`]);
  });

  test("a script that runs another browser than its name says is noticed", () => {
    setScript("test:firefox", "vitest run");
    expect(findTestGaps(workspace.root)).toEqual([
      `${folder}/test/button.browser.test.tsx does not run in firefox with "test:firefox"`,
    ]);
  });

  test("a test of behavior that is left out of one browser is noticed", () => {
    setScript("test:webkit", "TEST_BROWSER=webkit vitest run --exclude 'test/button.*'");
    expect(findTestGaps(workspace.root)).toEqual([
      `${folder}/test/button.browser.test.tsx does not run in webkit with "test:webkit"`,
    ]);
  });

  test("a test of behavior that runs only with the visual tests is noticed", () => {
    workspace.edit(`${folder}/vitest.visual.config.ts`, (text) =>
      text.replace("*.visual.test.", "*.{visual,effect}.test."),
    );
    workspace.write(`${folder}/test/button.effect.test.tsx`, "");
    expect(findTestGaps(workspace.root)).toEqual([
      `${folder}/test/button.effect.test.tsx is a test that never runs`,
    ]);
  });

  test("visual tests have to run in Chromium", () => {
    workspace.edit(`${folder}/vitest.visual.config.ts`, (text) =>
      text.replace('browser: "chromium"', 'browser: "firefox"'),
    );
    expect(findTestGaps(workspace.root)).toEqual([
      `${folder}/test/button.visual.test.tsx does not run in chromium with "test:visual"`,
    ]);
  });

  test("visual tests must not run with the others, where nothing they compare with exists", () => {
    workspace.edit(`${folder}/vitest.config.ts`, (text) =>
      text.replace("*.browser.test.{ts,tsx}", "*.{browser,visual}.test.{ts,tsx}"),
    );
    expect(findTestGaps(workspace.root)).toEqual(
      ["test", "test:firefox", "test:webkit"].map(
        (name) => `${folder}/test/button.visual.test.tsx also runs with "${name}"`,
      ),
    );
  });

  test("visual tests outside of packages/ never run, even with a script of their own", () => {
    const app = "apps/docs";
    workspace.install(app);
    workspace.write(`${app}/vitest.config.ts`, 'export default { test: { include: ["none"] } };');
    workspace.write(
      `${app}/vitest.visual.config.ts`,
      'export default { test: { name: "visual (chromium)", include: ["test/*.visual.test.tsx"] } };',
    );
    workspace.write(`${app}/test/page.visual.test.tsx`, "");
    workspace.edit(`${app}/package.json`, (text) => {
      const manifest = JSON.parse(text) as { scripts: Record<string, string> };
      manifest.scripts["test:visual"] = "vitest run --config vitest.visual.config.ts";
      return JSON.stringify(manifest);
    });
    expect(findTestGaps(workspace.root)).toEqual([
      `${app}/test/page.visual.test.tsx never runs: "test:visual" is for packages/ only`,
    ]);
  });

  test("a new package is checked without naming it anywhere", () => {
    workspace.write("packages/charts/package.json", '{ "name": "@tidebase-ui/charts" }');
    workspace.write("packages/charts/test/line.browser.test.tsx", "");
    expect(findTestGaps(workspace.root)).toEqual([
      'packages/charts has no "typecheck" script',
      'packages/charts has tests but no "test" script',
    ]);
  });
});
