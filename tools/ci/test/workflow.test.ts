import { spawnSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parse } from "yaml";
import { repository } from "./workspace.ts";

interface Step {
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
}
interface Workflow {
  on: Record<string, unknown>;
  permissions: unknown;
  jobs: Record<string, { if?: string; needs?: string[]; permissions?: unknown; steps: Step[] }>;
}

const read = (name: string) => readFileSync(join(repository, name), "utf8");
const workflows = globSync(".github/workflows/*.yml", { cwd: repository });
const { jobs } = parse(read(".github/workflows/checks.yml")) as Workflow;
const { "all-checks": last, ...others } = jobs;

test("all-checks waits for every other job and always runs", () => {
  expect(last?.needs?.toSorted()).toEqual(Object.keys(others).sort());
  expect(last?.if).toBe("always()");
});

test.each([
  ["success", 0],
  ["failure", 1],
  ["cancelled", 1],
  ["skipped", 1],
])("when one job ends with %s, all-checks exits with %i", (result, code) => {
  const { status } = spawnSync("bash", ["-e", "-c", last?.steps[0]?.run ?? ""], {
    env: {
      ...process.env,
      NEEDS: JSON.stringify({ build: { result: "success" }, trial: { result } }),
    },
  });
  expect(status).toBe(code);
});

test("the job that saves the build cache never puts the result of a check in it", () => {
  const saving = Object.values(jobs).filter(({ steps }) =>
    steps.some(({ uses }) => uses?.startsWith("actions/cache/save@")),
  );
  expect(saving).toHaveLength(1);
  const commands = saving[0]?.steps.flatMap(({ run }) => run ?? []);
  expect(commands).toEqual(["pnpm compare-builds", "pnpm build", "pnpm size"]);
});

test.each(workflows)("%s gives code from a fork nothing to steal or change", (name) => {
  const workflow = parse(read(name)) as Workflow;
  expect(workflow.on).not.toHaveProperty("pull_request_target");
  expect(workflow.on).not.toHaveProperty("workflow_run");
  if (!("pull_request" in workflow.on)) return;
  expect(workflow.permissions).toEqual({ contents: "read" });
  expect(read(name)).not.toMatch(/\bsecrets\b/);
  for (const { permissions, steps } of Object.values(workflow.jobs)) {
    expect(permissions).toBeUndefined();
    for (const step of steps) {
      if (step.uses?.startsWith("actions/checkout@")) {
        expect(step.with).toMatchObject({ "persist-credentials": false });
      }
      // Names of branches and titles would run as code. They have to go through `env`.
      expect(step.run ?? "").not.toMatch(/\$\{\{\s*(github|inputs)\b/);
    }
  }
});

test.each([...workflows, ...globSync(".github/actions/*/action.yml", { cwd: repository })])(
  "%s names actions of others by commit",
  (name) => {
    const uses = read(name).match(/uses: .+/g) ?? [];
    const loose = uses.filter((line) => !/^uses: (\.\/|\S+@[0-9a-f]{40} # v[\d.]+$)/.test(line));
    expect(loose).toEqual([]);
  },
);
