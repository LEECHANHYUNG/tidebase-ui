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
  for (const name of ["biome.json", ".gitignore", "tools/lint/no-raw-color.grit"]) {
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

test("only the file with the raw token values may hold raw colors", () => {
  const code = 'export const plum = "oklch(0.45 0.155 338)";';
  expect(lint("packages/tokens/src/primitives.ts", code)).toEqual([]);
  expect(lint("packages/tokens/src/semantic.ts", code)).toEqual([rawColor]);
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
