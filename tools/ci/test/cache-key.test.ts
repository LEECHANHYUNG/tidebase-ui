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

/** Runs of a task with the same hash share one result in the cache. */
function hashOf(task: string, env: Record<string, string> = {}): string {
  const { CI, NODE_ENV, NODE_OPTIONS, ...rest } = process.env;
  const { stdout, stderr } = spawnSync(turbo, ["run", task.split("#")[1]!, "--dry=json"], {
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
  ["docs#build", "NEXT_PRIVATE_ANYTHING"],
  ["storybook-app#build", "STORYBOOK_THEME"],
])("%s is built again when %s changes", (task, name) => {
  expect(hashOf(task, { [name]: "1" })).not.toBe(hashOf(task));
});

test("a build is shared between commands that run it in different ways", () => {
  expect(hashOf(BUILD, { npm_lifecycle_event: "test" })).toBe(hashOf(BUILD));
});

function touch(file: string) {
  if (workspace.exists(file)) workspace.edit(file, (text) => `${text}\n`);
  else workspace.write(file, "");
}

test.each([
  ".node-version",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  "tools/build/src/index.ts",
  "packages/tokens/src/index.js",
])("packages/react is built again when %s changes", (file) => {
  const before = hashOf(BUILD);
  touch(file);
  expect(hashOf(BUILD)).not.toBe(before);
});

// A comment there is a description on the site.
test.each(["docs#build", "docs#test"])(
  "%s runs again when the code of a component changes",
  (task) => {
    const before = hashOf(task);
    touch("packages/react/src/index.js");
    expect(hashOf(task)).not.toBe(before);
  },
);

test.each(["docs#test", "trial#test"])("%s runs again when its server helper changes", (task) => {
  const before = hashOf(task);
  touch("tools/build/src/start-next.ts");
  expect(hashOf(task)).not.toBe(before);
});

const CI = "@tidebase-ui/ci#test";

// test-gaps.test.ts and workflow.test.ts look at these files, and size.test.ts runs the real build.
test.each([
  "packages/react/package.json",
  "packages/react/vitest.config.ts",
  "packages/react/vitest.visual.config.ts",
  "packages/react/test/checkbox.test.tsx",
  "packages/react/test/button.browser.spec.tsx",
  "packages/react/src/deep/Slider.Test.tsx",
  "apps/storybook/test/start_test.ts",
  "apps/trial/test/amounts.ts",
  "tools/build/src/check-package.ts",
  "apps/docs/vercel.json",
  "pnpm-lock.yaml",
])("the tests of this package run again when %s changes", (file) => {
  const before = hashOf(CI);
  touch(file);
  expect(hashOf(CI)).not.toBe(before);
});

test.each([
  "packages/react/src/button.tsx",
  "packages/react/node_modules/some/some.test.ts",
  "packages/react/dist/some.test.js",
  "packages/react/.turbo/turbo-test.log",
])("the tests of this package do not run again when %s changes", (file) => {
  const before = hashOf(CI);
  touch(file);
  expect(hashOf(CI)).toBe(before);
});
