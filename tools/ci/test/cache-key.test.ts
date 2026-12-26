import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createWorkspace, type Workspace } from "./workspace.ts";

const turbo = join(import.meta.dirname, "../node_modules/.bin/turbo");
let workspace: Workspace;

beforeAll(() => {
  workspace = createWorkspace();
});
afterAll(() => workspace.dispose());

/** Builds with the same hash share one result in the cache. */
function hashOf(task: string, env: Record<string, string> = {}): string {
  const { CI, NODE_ENV, NODE_OPTIONS, ...rest } = process.env;
  const { stdout, stderr } = spawnSync(turbo, ["run", "build", "--dry=json"], {
    cwd: workspace.root,
    env: { ...rest, ...env } as NodeJS.ProcessEnv,
    encoding: "utf8",
  });
  if (!stdout) throw new Error(stderr);
  const { tasks } = JSON.parse(stdout) as { tasks: { taskId: string; hash: string }[] };
  const found = tasks.find(({ taskId }) => taskId === task);
  if (!found) throw new Error(`There is no ${task}.`);
  return found.hash;
}

const BUILD = "@tidebase-ui/react#build";

test.each([
  [BUILD, "CI"],
  [BUILD, "NODE_ENV"],
  [BUILD, "NODE_OPTIONS"],
  ["trial#build", "NEXT_PRIVATE_ANYTHING"],
  ["storybook-app#build", "STORYBOOK_THEME"],
])("%s is built again when %s changes", (task, name) => {
  expect(hashOf(task, { [name]: "1" })).not.toBe(hashOf(task));
});

test("a build is shared between commands that run it in different ways", () => {
  expect(hashOf(BUILD, { npm_lifecycle_event: "test" })).toBe(hashOf(BUILD));
});

test.each([
  ".node-version",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  "tools/build/src/index.ts",
  "packages/tokens/src/index.js",
])("packages/react is built again when %s changes", (file) => {
  const before = hashOf(BUILD);
  if (workspace.exists(file)) workspace.edit(file, (text) => `${text}\n`);
  else workspace.write(file, "");
  expect(hashOf(BUILD)).not.toBe(before);
});
