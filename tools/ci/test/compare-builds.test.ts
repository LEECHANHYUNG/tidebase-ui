import { afterEach, beforeEach, expect, test } from "vitest";
import { compareBuilds } from "../src/compare-builds.ts";
import { createWorkspace, type Workspace } from "./workspace.ts";

let workspace: Workspace;

beforeEach(() => {
  workspace = createWorkspace();
});
afterEach(() => workspace.dispose());

const compare = () => compareBuilds(workspace.root);

test("builds that are the same have no differences, and it tells where the cache came from", () => {
  expect(compare()).toEqual({ cacheWasReady: false, count: 2, differences: [] });
  expect(compare()).toEqual({ cacheWasReady: true, count: 2, differences: [] });
});

test("it notices a file that the build reads but turbo.json does not name, every time", () => {
  workspace.setBuild("packages/react", "mkdir -p dist && cp ../../outside.txt dist/");
  workspace.write("outside.txt", "before");
  expect(compare().differences).toEqual([]);

  workspace.write("outside.txt", "after");
  const differences = ["packages/react/dist/outside.txt: 내용이 다름"];
  expect(compare()).toMatchObject({ cacheWasReady: true, differences });
  expect(compare()).toMatchObject({ cacheWasReady: true, differences });
});

test("it notices files that only one of the builds has", () => {
  workspace.setBuild("packages/react", "mkdir -p dist && cp ../../outside/* dist/");
  workspace.write("outside/old.txt", "");
  compare();
  workspace.remove("outside/old.txt");
  workspace.write("outside/new.txt", "");
  expect(compare().differences).toEqual([
    "packages/react/dist/new.txt: 새로 만든 빌드에만 있음",
    "packages/react/dist/old.txt: 캐시를 쓴 빌드에만 있음",
  ]);
});

test("it fails when there is no cache to compare with", () => {
  workspace.edit("turbo.json", (text) =>
    text.replace('"outputs": ["dist/**"]', '"outputs": ["dist/**"], "cache": false'),
  );
  expect(compare).toThrow("did not come from the cache");
});

test("it fails when a build fails", () => {
  workspace.setBuild("packages/react", "echo the reason && exit 1");
  expect(compare).toThrow("the reason");
});

test("the command fails when the builds differ, and only then", () => {
  workspace.setBuild("packages/react", "mkdir -p dist && cp ../../outside.txt dist/");
  workspace.write("outside.txt", "before");
  const same = workspace.runCommand("compare-builds.ts");
  expect(same.status).toBe(0);
  expect(same.summary).toContain("새로 만든 빌드가 같습니다");

  workspace.write("outside.txt", "after");
  const different = workspace.runCommand("compare-builds.ts");
  expect(different.status).toBe(1);
  expect(different.summary).toContain("- packages/react/dist/outside.txt: 내용이 다름");
});
