import { spawnSync } from "node:child_process";
import {
  constants,
  cpSync,
  existsSync,
  globSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";

const docs = join(import.meta.dirname, "..");
const store = join(docs, "../../node_modules/.pnpm");

/** The name of a file in the app, and what is in it. */
export type Files = Record<string, string>;

/**
 * Makes new Next.js apps in a folder outside of the repository, where they find none of its
 * settings. Nothing is downloaded: the packages are copies of what is installed here.
 */
export function newApps(packages: string[]) {
  // macOS reaches its temporary folder through a link, and Turbopack compares real paths.
  const root = realpathSync(mkdtempSync(join(tmpdir(), "tidebase-app-")));
  const modules = join(root, "node_modules");

  /** Copies a folder of the store of pnpm, and those that it links to. */
  function copyFromStore(id: string) {
    const target = join(modules, ".pnpm", id);
    if (existsSync(target)) return;
    const options = { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE };
    cpSync(join(store, id), target, options);
    for (const name of globSync(["*", "@*/*"], { cwd: join(store, id, "node_modules") })) {
      const path = join(store, id, "node_modules", name);
      if (lstatSync(path).isSymbolicLink()) copyFromStore(folderInStore(path));
    }
  }
  for (const name of packages) {
    const installed = join(docs, "node_modules", name);
    copyFromStore(folderInStore(installed));
    link(join(modules, ".pnpm", relative(store, realpathSync(installed))), join(modules, name));
  }
  link(join(modules, "next/dist/bin/next"), join(modules, ".bin/next"));
  for (const file of ["package.json", "dist"]) {
    const target = join(modules, "@tidebase-ui/react", file);
    cpSync(join(docs, "node_modules/@tidebase-ui/react", file), target, { recursive: true });
  }

  return {
    /** Returns the folder of the app. */
    add(name: string, files: Files) {
      const app = join(root, name);
      const all: Files = {
        "package.json": JSON.stringify({ name, private: true }),
        // `cacheComponents` is on in an app that create-next-app makes.
        "next.config.ts": `export default ${JSON.stringify({
          cacheComponents: true,
          turbopack: { root },
          agentRules: false,
          experimental: { agentUpgrade: false },
          devIndicators: false,
        })};`,
        ...files,
      };
      for (const [file, content] of Object.entries(all)) {
        mkdirSync(dirname(join(app, file)), { recursive: true });
        writeFileSync(join(app, file), content);
      }
      link(modules, join(app, "node_modules"));
      return app;
    },
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
}

const folderInStore = (path: string) => relative(store, realpathSync(path)).split(sep)[0]!;

function link(target: string, path: string) {
  mkdirSync(dirname(path), { recursive: true });
  symlinkSync(target, path);
}

export function build(app: string, ...options: string[]) {
  // Vitest sets it to "test", which is not a mode that Next.js builds for.
  const { NODE_ENV: _, ...env } = process.env;
  const { status, stdout, stderr } = spawnSync(
    "node_modules/.bin/next",
    ["build", ...options],
    // The type of `env` wants NODE_ENV, which Next.js sets itself.
    { cwd: app, env: env as NodeJS.ProcessEnv, encoding: "utf8" },
  );
  if (status !== 0) throw new Error(`next build failed:\n${stdout}\n${stderr}`);
}
