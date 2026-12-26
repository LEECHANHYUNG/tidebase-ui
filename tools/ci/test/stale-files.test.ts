import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createWorkspace, packageFolders, type Workspace } from "./workspace.ts";

const turbo = join(import.meta.dirname, "../node_modules/.bin/turbo");
let workspace: Workspace;

beforeEach(() => {
  workspace = createWorkspace();
});
afterEach(() => workspace.dispose());

const published = packageFolders.filter((folder) => folder.startsWith("packages/"));

test.each(published)(
  "%s: a deleted source file leaves nothing in dist when the build comes from the cache",
  (folder) => {
    const build = () => workspace.run(turbo, "run", "build", `--filter=./${folder}`);
    build();
    workspace.write(`${folder}/src/extra.js`, "export {};\n");
    build();
    expect(workspace.exists(`${folder}/dist/extra.js`)).toBe(true);

    workspace.remove(`${folder}/src/extra.js`);
    expect(build()).not.toContain("cache miss");
    expect(workspace.exists(`${folder}/dist/index.js`)).toBe(true);
    expect(workspace.exists(`${folder}/dist/extra.js`)).toBe(false);
  },
);
