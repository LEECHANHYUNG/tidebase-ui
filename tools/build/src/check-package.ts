import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, matchesGlob } from "node:path";
import type { TsdownPlugin } from "tsdown";
import { findBoundaryProblems, importedNames, type Module, type Node } from "./client-boundary.ts";

/** Fails the build when what it wrote would break in a product. */
export function checkPackage(cwd: string): TsdownPlugin {
  return {
    name: "tidebase:check-package",
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const files = Object.values(bundle);
        const modules: Module[] = files
          .filter((file) => file.type === "chunk")
          // Type declarations come out of the same build.
          .filter(({ fileName }) => fileName.endsWith(".js"))
          .map(({ fileName, code, imports, isEntry }) => ({
            fileName,
            imports,
            isEntry,
            program: this.parse(code) as unknown as Node,
          }));
        const problems = [
          ...findBoundaryProblems(modules, clientOnlyNames(cwd)),
          ...findSideEffectsProblems(
            JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).sideEffects,
            files.map(({ fileName }) => `dist/${fileName}`),
          ),
          ...modules
            .filter(({ program }) => importedNames(program).some((name) => name.endsWith(".css")))
            .map(({ fileName }) => `${fileName} imports CSS, which Node cannot load.`),
        ];
        if (problems.length > 0) this.error(`\n${problems.map((it) => `- ${it}`).join("\n")}`);
      },
    },
  };
}

/** Everything React and React DOM leave out of the versions that server components get. */
function clientOnlyNames(cwd: string): Set<string> {
  const load = createRequire(join(cwd, "package.json"));
  const names = ["react", "react-dom"].flatMap((name) => {
    try {
      load.resolve(name);
    } catch {
      return [];
    }
    // React DOM refuses to load for the server next to the React of the browser.
    const onServer = execFileSync(
      "node",
      ["--conditions=react-server", "-p", `JSON.stringify(Object.keys(require("${name}")))`],
      { cwd, encoding: "utf8" },
    );
    const shared = new Set(JSON.parse(onServer) as string[]);
    return Object.keys(load(name)).filter((it) => !shared.has(it));
  });
  return new Set(names);
}

/**
 * Bundlers drop files that `sideEffects` leaves out when nothing from them is used.
 * CSS has to be listed or it disappears, and JavaScript must not be or it all stays.
 */
export function findSideEffectsProblems(sideEffects: unknown, files: string[]): string[] {
  if (!Array.isArray(sideEffects)) {
    return ["package.json needs a `sideEffects` list that names its CSS."];
  }
  const isListed = (file: string) =>
    sideEffects.some((pattern: string) => {
      const path = pattern.replace(/^\.\//, "");
      // Bundlers look for a pattern without a slash in every folder.
      return matchesGlob(file, path.includes("/") ? path : `**/${path}`);
    });
  return files.flatMap((file) => {
    if (file.endsWith(".css") && !isListed(file)) return [`\`sideEffects\` leaves out ${file}.`];
    if (file.endsWith(".js") && isListed(file)) return [`\`sideEffects\` must not list ${file}.`];
    return [];
  });
}
