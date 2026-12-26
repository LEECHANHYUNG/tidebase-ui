import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const repository = join(import.meta.dirname, "../../..");

/** Every package of this repository, by folder. */
export const packageFolders = globSync("{packages,apps,tools}/*/package.json", {
  cwd: repository,
}).map(dirname);

interface Manifest {
  name: string;
  scripts?: Record<string, string>;
}

/**
 * A copy of this repository with its real settings and packages but none of their code,
 * and with a build that only copies files.
 */
export function createWorkspace() {
  const root = mkdtempSync(join(tmpdir(), "tidebase-ci-"));
  const path = (name: string) => join(root, name);
  const write = (name: string, content: string) => {
    mkdirSync(dirname(path(name)), { recursive: true });
    writeFileSync(path(name), content);
  };

  for (const name of [
    ".changeset/config.json",
    ".gitignore",
    ".node-version",
    "pnpm-lock.yaml",
    "tsconfig.base.json",
    "turbo.json",
  ]) {
    cpSync(join(repository, name), path(name));
  }
  const { packageManager } = JSON.parse(readFileSync(join(repository, "package.json"), "utf8"));
  write("package.json", JSON.stringify({ name: "root", private: true, packageManager }));
  // Nothing is installed here, and pnpm would do it before running a script.
  write(
    "pnpm-workspace.yaml",
    `${readFileSync(join(repository, "pnpm-workspace.yaml"), "utf8")}\nverifyDepsBeforeRun: false\n`,
  );

  for (const folder of packageFolders) {
    const manifest = JSON.parse(
      readFileSync(join(repository, folder, "package.json"), "utf8"),
    ) as Manifest;
    const isPublic = folder.startsWith("packages/");
    write(
      `${folder}/package.json`,
      JSON.stringify({
        ...manifest,
        scripts: {
          ...manifest.scripts,
          // Like tsdown, it empties the folder first.
          ...(isPublic && { build: "rm -rf dist && cp -R src dist" }),
        },
      }),
    );
    if (isPublic) write(`${folder}/src/index.js`, "export {};\n");
  }

  const run = (command: string, ...args: string[]) =>
    execFileSync(command, args, { cwd: root, encoding: "utf8", stdio: "pipe" });
  run("git", "init", "--quiet", "--initial-branch=main");

  const edit = (name: string, change: (text: string) => string) =>
    write(name, change(readFileSync(path(name), "utf8")));

  return {
    root,
    path,
    write,
    edit,
    run,
    setBuild: (folder: string, build: string) =>
      edit(`${folder}/package.json`, (text) => {
        const manifest = JSON.parse(text) as Manifest;
        return JSON.stringify({ ...manifest, scripts: { ...manifest.scripts, build } });
      }),
    exists: (name: string) => existsSync(path(name)),
    remove: (name: string) => rmSync(path(name)),
    dispose: () => rmSync(root, { recursive: true, force: true }),
  };
}

export type Workspace = ReturnType<typeof createWorkspace>;
