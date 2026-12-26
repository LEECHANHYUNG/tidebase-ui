import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { isChangesetMissing } from "../src/changeset-notice.ts";
import { createWorkspace, packageFolders, repository, type Workspace } from "./workspace.ts";

let workspace: Workspace;

beforeEach(() => {
  workspace = createWorkspace();
  commit();
  workspace.run("git", "switch", "--quiet", "--create", "feat/base");
  workspace.write("packages/react/src/base.js", "");
  commit();
  workspace.run("git", "switch", "--quiet", "--create", "feat/change");
});
afterEach(() => workspace.dispose());

function commit() {
  workspace.run("git", "add", "--all");
  const author = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
  workspace.run("git", ...author, "commit", "--quiet", "--message", "test");
}

function change(files: Record<string, string>) {
  for (const [name, content] of Object.entries(files)) workspace.write(name, content);
  commit();
}

const isMissing = (base = "feat/base") => isChangesetMissing(workspace.root, base);
const patch = '---\n"@tidebase-ui/tokens": patch\n---\n\n색을 바꾼다.\n';

const published = packageFolders.filter((folder) => folder.startsWith("packages/"));
const others = packageFolders.filter((folder) => !folder.startsWith("packages/"));

test.each(published)("%s needs a changeset when what it publishes changes", (folder) => {
  change({ [`${folder}/src/index.js`]: "export const changed = 1;" });
  expect(isMissing()).toBe(true);
});

test.each(others)("%s never needs one", (folder) => {
  change({ [`${folder}/src/index.ts`]: "" });
  expect(isMissing()).toBe(false);
});

test("tests, their settings and documents do not need one", () => {
  change({
    "packages/react/test/button.browser.test.tsx": "",
    "packages/react/vitest.config.ts": "",
    "packages/react/vitest.visual.config.ts": "",
    "packages/react/README.md": "",
    "docs/decisions.md": "",
  });
  expect(isMissing()).toBe(false);
});

test.each([
  ["says what changed", patch],
  ["is empty on purpose", "---\n---\n"],
])("a changeset that %s is enough", (_name, content) => {
  change({ "packages/react/src/index.js": "changed", ".changeset/brave-cats-run.md": content });
  expect(isMissing()).toBe(false);
});

test("a source file with a name that is not English needs a changeset too", () => {
  change({ "packages/react/src/버튼.js": "" });
  expect(isMissing()).toBe(true);
});

test("a changeset with a name that is not English counts", () => {
  change({ "packages/react/src/index.js": "changed", ".changeset/버튼-수정.md": patch });
  expect(isMissing()).toBe(false);
});

test("the command warns on the pull request without failing, and only when one is missing", () => {
  change({ "docs/decisions.md": "" });
  const enough = workspace.runCommand("changeset-notice.ts", "feat/base");
  expect(enough).toMatchObject({ status: 0, summary: "" });
  expect(enough.stdout).not.toContain("::warning");

  change({ "packages/react/src/index.js": "changed" });
  const missing = workspace.runCommand("changeset-notice.ts", "feat/base");
  expect(missing.status).toBe(0);
  expect(missing.stdout).toMatch(
    /^::warning title=.*변경 설명 파일이 없습니다.*::.*pnpm changeset/m,
  );
  expect(missing.summary).toContain("변경 설명 파일이 없습니다");
});

test("the command fails when it cannot tell", () => {
  expect(workspace.runCommand("changeset-notice.ts", "origin/nowhere").status).toBe(1);
  expect(workspace.runCommand("changeset-notice.ts").status).toBe(1);
});

test("a pull request on top of another one is compared with that one", () => {
  change({ "docs/decisions.md": "" });
  expect(isMissing("feat/base")).toBe(false);
  expect(isMissing("main")).toBe(true);
});

test("the changeset of the pull request below does not count for this one", () => {
  change({ ".changeset/brave-cats-run.md": patch });
  workspace.run("git", "switch", "--quiet", "--create", "feat/above");
  change({ "packages/react/src/index.js": "changed" });
  expect(isMissing("feat/change")).toBe(true);
});

test.each<[string, string, Record<string, string>]>([
  ["the base does not exist", "origin/nowhere", {}],
  ["the settings are broken", "feat/base", { ".changeset/config.json": "{" }],
  ["a changeset is broken", "feat/base", { ".changeset/brave-cats-run.md": "no header" }],
])("it fails, and does not just warn, when %s", (_name, base, files) => {
  change({ "packages/react/src/index.js": "changed", ...files });
  expect(() => isMissing(base)).toThrow("Changesets failed");
});

test("published packages move to the same version together, and nothing else moves", () => {
  change({ ".changeset/brave-cats-run.md": patch });
  workspace.run(
    join(repository, "node_modules/.bin/changeset"),
    ..."status --since feat/base --output plan.json".split(" "),
  );
  const { releases } = JSON.parse(readFileSync(workspace.path("plan.json"), "utf8")) as {
    releases: { name: string; type: string; newVersion: string }[];
  };
  const moved = releases.filter(({ type }) => type !== "none");
  expect(moved.map(({ name, newVersion }) => `${name} ${newVersion}`).sort()).toEqual(
    published.map((folder) => `@tidebase-ui/${basename(folder)} 0.0.1`).sort(),
  );
});
