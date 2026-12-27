import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { repository } from "./workspace.ts";

const app = join(repository, "apps/docs");

test("the command for Vercel builds the packages before the site", () => {
  const { buildCommand } = JSON.parse(readFileSync(join(app, "vercel.json"), "utf8")) as {
    buildCommand: string;
  };
  // Vercel runs it in the folder of the app.
  const { stdout, stderr } = spawnSync(`${buildCommand} --dry=json`, {
    cwd: app,
    shell: true,
    encoding: "utf8",
  });
  if (!stdout) throw new Error(stderr);
  const { tasks } = JSON.parse(stdout) as { tasks: { taskId: string; dependencies: string[] }[] };
  const site = tasks.find(({ taskId }) => taskId === "docs#build");
  expect(site?.dependencies).toEqual(
    expect.arrayContaining(["@tidebase-ui/react#build", "@tidebase-ui/tokens#build"]),
  );
});
