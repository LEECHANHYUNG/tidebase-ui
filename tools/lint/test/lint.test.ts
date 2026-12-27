import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

const repository = join(import.meta.dirname, "../../..");
const biome = join(import.meta.dirname, "../node_modules/.bin/biome");
let workspace: string;

/** A made-up workspace that uses the real rules of this repository. */
beforeAll(() => {
  workspace = mkdtempSync(join(tmpdir(), "tidebase-lint-"));
  for (const name of [
    "biome.json",
    ".gitignore",
    "tools/lint/no-raw-color.grit",
    "tools/lint/no-raw-color-css.grit",
    "tools/lint/no-url-pathname.grit",
  ]) {
    cpSync(join(repository, name), join(workspace, name));
  }
  write("package.json", JSON.stringify({ private: true, devDependencies: { "only-root": "1" } }));
  for (const name of ["react", "tokens"]) {
    write(
      `packages/${name}/package.json`,
      JSON.stringify({ name, dependencies: { react: "19" }, devDependencies: { vitest: "5" } }),
    );
  }
});
afterAll(() => rmSync(workspace, { recursive: true, force: true }));

function write(name: string, content: string) {
  mkdirSync(dirname(join(workspace, name)), { recursive: true });
  writeFileSync(join(workspace, name), content);
}

/** Lints one file and returns the message of every problem in it. */
function lint(name: string, content: string): string[] {
  write(name, content);
  const { stdout, stderr } = spawnSync(biome, ["lint", "--reporter=json", name], {
    cwd: workspace,
    encoding: "utf8",
  });
  try {
    const { diagnostics } = JSON.parse(stdout) as { diagnostics: { message: unknown }[] };
    return diagnostics.map(({ message }) => JSON.stringify(message));
  } catch {
    throw new Error(`Biome did not run:\n${stdout}\n${stderr}`);
  }
}

const rawColor = expect.stringContaining("Use a color token instead of a raw color");

test.each([
  'export const color = "#fff";',
  'export const color = "#7a336fcc";',
  'export const color = "oklch(0.45 0.155 338)";',
  'export const color = "RGB(0 0 0 / 0.5)";',
  "export const shadow = `0 1px 2px hsl(0 0% 0%)`;",
  'export const style = { backgroundColor: "rebeccapurple" };',
  'export const style = { border: "1px solid black" };',
  'export const style = (on: boolean) => ({ color: on ? "white" : "inherit" });',
  'export const Mark = () => <circle fill="tomato" />;',
])("a raw color is reported: %s", (code) => {
  expect(lint("packages/react/src/example.tsx", code)).toEqual([rawColor]);
});

test.each([
  "export const style = { color: vars.color.text.brand.default };",
  'export const style = { color: "CanvasText", background: "transparent", fill: "currentColor" };',
  'export const mix = "color-mix(in oklch, var(--tide-color-bg-page), transparent)";',
  'export const label = { tone: "red", href: "#before", text: "Black Friday" };',
])("anything else is not: %s", (code) => {
  expect(lint("packages/react/src/example.tsx", code)).toEqual([]);
});

test.each([
  ".a { color: #ff0000; }",
  ".a { color: OKLCH(0.45 0.155 338); }",
  ".a { box-shadow: 0 1px 2px rgb(0 0 0 / 0.5); }",
  ".a { color: tomato; }",
  ".a { border: 1px solid black; }",
  ".a { column-rule: 1px solid Red; }",
  ".a { filter: drop-shadow(0 0 1px black); }",
  ".a { color: var(--tide-color-text-brand, tomato); }",
  ".a { background: color-mix(in oklch, var(--tide-color-bg-page), white); }",
  "@media (width > 1px) { .a { &:hover { color: red; } } }",
  ".a { --plum: #fff; }",
  ".a { --plum: oklch(0.45 0.155 338); }",
  ".a { --plum: tomato; }",
])("a raw color in a CSS file is reported: %s", (code) => {
  expect(lint("packages/react/src/example.css", code)).toEqual([rawColor]);
  expect(lint("apps/storybook/.storybook/example.css", code)).toEqual([rawColor]);
});

test.each([
  ".a { color: var(--tide-color-text-brand); border-color: var(--tide-black); }",
  ".a { background: transparent; border: 1px solid currentColor; fill: inherit; }",
  ".a { background: Canvas; color: CanvasText; border: 1px solid ButtonBorder; }",
  ".a { background: color-mix(in oklch, var(--tide-color-bg-page), transparent); }",
  ".a { color: /* not #fff, red or rgb(0 0 0) */ var(--tide-color-text-brand); }",
  '.a { animation-name: red; grid-area: tan; content: "#fff"; }',
  ".a { outline-offset: calc(tan(30deg) * 1px); }",
  ".a { fill: url(#fff); background: url(#black); mask: url(black.svg); }",
  '#fff, .black, [data-tone="red"] { color: inherit; }',
  "@supports (color: oklch(0 0 0)) or (color: red) { .a { color: inherit; } }",
])("anything else in a CSS file is not: %s", (code) => {
  expect(lint("packages/react/src/example.css", code)).toEqual([]);
});

test("CSS files of the tests and the trial app may hold raw colors", () => {
  const code = ".a { color: #ff0000; }";
  expect(lint("packages/react/test/example.css", code)).toEqual([]);
  expect(lint("apps/trial/app/example.css", code)).toEqual([]);
});

test("only the file with the raw token values may hold raw colors", () => {
  const code = 'export const plum = "oklch(0.45 0.155 338)";';
  expect(lint("packages/tokens/src/primitives.ts", code)).toEqual([]);
  expect(lint("packages/tokens/src/semantic.ts", code)).toEqual([rawColor]);
});

const urlPath = expect.stringContaining("Use import.meta.dirname");

test.each([
  'export const folder = new URL("..", import.meta.url).pathname;',
  "export const folder = new URL(name, import.meta.url).pathname;",
  'export const { pathname } = new URL("..", import.meta.url);',
])("a file path that breaks on spaces and Hangul is reported: %s", (code) => {
  expect(lint("tools/build/src/example.ts", code)).toEqual([urlPath]);
  expect(lint("packages/react/test/example.ts", code)).toEqual([urlPath]);
});

test.each([
  'export const folder = join(import.meta.dirname, "..");',
  'export const file = new URL("../styles.css", import.meta.url);',
  "export const path = new URL(request.url).pathname;",
])("other paths and addresses are not: %s", (code) => {
  expect(lint("tools/build/src/example.ts", code)).toEqual([]);
});

const undeclared = expect.stringContaining("isn't specified in");
const use = (name: string) => `import { it } from "${name}";\nexport const x = it;`;

test("a dependency that only the root declares is reported", () => {
  expect(lint("packages/react/src/example.ts", use("only-root"))).toEqual([undeclared]);
  expect(lint("packages/react/src/example.ts", use("react"))).toEqual([]);
});

test("a development dependency may be used in tests but not in what is published", () => {
  expect(lint("packages/react/src/example.ts", use("vitest"))).toEqual([undeclared]);
  expect(lint("packages/react/test/example.ts", use("vitest"))).toEqual([]);
});
