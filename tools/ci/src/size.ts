import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { bundle } from "@tidebase-ui/build/bundle";
import { type ESTree, parseAst } from "vite";
import { report } from "./report.ts";

export interface Size {
  /** What a product imports, such as "Menu, MenuContent, MenuItem". */
  name: string;
  minified: number;
  gzipped: number;
}

/**
 * What a product pays for each component when it uses no other, and for the CSS.
 * Components come from the public files, so a new one shows up on its own.
 */
export async function measurePackage(cwd: string): Promise<Size[]> {
  const { name, exports } = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")) as {
    name: string;
    exports: Record<string, string | { default: string }>;
  };
  const sizes: Size[] = [];
  for (const [path, target] of Object.entries(exports)) {
    // Behaviors, and what makes React components of them, are parts to build components from.
    if (/\/behaviors(\/|$)/.test(path)) continue;
    const address = name + path.slice(1);
    if (typeof target === "string") {
      const { css } = await bundle(cwd, `import "${address}";`, { minify: true });
      sizes.push(measure(path.slice(2), css));
      continue;
    }
    for (const names of readComponents(join(cwd, target.default))) {
      const list = names.join(", ");
      const { js } = await bundle(
        cwd,
        `import { ${list} } from "${address}"; console.log(${list});`,
        { minify: true },
      );
      sizes.push(measure(list, js));
    }
  }
  return sizes;
}

function measure(name: string, code: string): Size {
  if (code === "") throw new Error(`Nothing was left of ${name}, so it has no size.`);
  return { name, minified: Buffer.byteLength(code), gzipped: gzipSync(code).length };
}

/**
 * The names a public file exports, grouped by the file they come from: one per component.
 * The build writes `export ... from` when that is one file, and otherwise imports first
 * and one `export` with the names of all of them.
 */
function readComponents(file: string): string[][] {
  const { body } = parseAst(readFileSync(file, "utf8"));
  /** Where a name comes from, by the name it has inside the public file. */
  const origins = new Map<string, string>();
  for (const statement of body) {
    if (statement.type !== "ImportDeclaration") continue;
    for (const { local } of statement.specifiers) origins.set(local.name, statement.source.value);
  }

  const unclear = `${file} does more than pass on components, so they cannot be told apart.`;
  const groups = new Map<string, string[]>();
  for (const statement of body) {
    if (statement.type === "ImportDeclaration") continue;
    if (statement.type !== "ExportNamedDeclaration" || statement.declaration) {
      throw new Error(unclear);
    }
    for (const { local, exported } of statement.specifiers) {
      const from = statement.source?.value ?? origins.get(nameOf(local));
      if (from === undefined) throw new Error(unclear);
      groups.set(from, [...(groups.get(from) ?? []), nameOf(exported)]);
    }
  }
  if (groups.size === 0) throw new Error(`${file} exports no component.`);
  return [...groups.values()];
}

const nameOf = (name: ESTree.ModuleExportName) =>
  name.type === "Literal" ? name.value : name.name;

export function formatSizes(sizes: Size[]): string {
  const kilobytes = (bytes: number) => `${(bytes / 1000).toFixed(2)} kB`;
  return [
    "| 하나만 불러올 때 | 줄인 크기 | gzip |",
    "| --- | ---: | ---: |",
    ...sizes.map(
      ({ name, minified, gzipped }) =>
        `| \`${name}\` | ${kilobytes(minified)} | ${kilobytes(gzipped)} |`,
    ),
  ].join("\n");
}

if (import.meta.main) {
  const sizes = await measurePackage(join(import.meta.dirname, "../../../packages/react"));
  report(`### 용량\n\n${formatSizes(sizes)}\n\nReact와 React DOM은 뺐습니다. 상한은 없습니다.`);
}
