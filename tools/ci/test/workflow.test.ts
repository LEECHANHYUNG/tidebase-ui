import { spawnSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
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

describe("the workflow that puts Storybook on GitHub Pages", () => {
  const text = read(".github/workflows/storybook.yml");
  const workflow = parse(text) as Workflow;
  const { pages, build, deploy } = workflow.jobs;

  test("it runs for main and by hand, never for a pull request", () => {
    expect(workflow.on).toEqual({ push: { branches: ["main"] }, workflow_dispatch: null });
  });

  test("only the job that deploys may change anything, and it runs no code of ours", () => {
    expect(Object.keys(workflow.jobs)).toEqual(["pages", "build", "deploy"]);
    expect(workflow.permissions).toEqual({});
    expect(pages?.permissions).toEqual({ contents: "read", pages: "read" });
    expect(build?.permissions).toEqual({ contents: "read" });
    expect(deploy?.permissions).toEqual({ pages: "write", "id-token": "write" });
    expect(deploy?.steps.map(({ run, uses }) => run ?? uses?.split("@")[0])).toEqual([
      "actions/deploy-pages",
    ]);
    for (const { steps } of Object.values(workflow.jobs)) {
      for (const step of steps.filter(({ uses }) => uses?.startsWith("actions/checkout@"))) {
        expect(step.with).toMatchObject({ "persist-credentials": false });
      }
    }
  });

  test("everything after the first job waits for Pages to be on", () => {
    expect(pages?.steps.at(-1)?.run).toBe("node tools/ci/src/pages-status.ts");
    expect(build).toMatchObject({ needs: "pages", if: "needs.pages.outputs.is-on == 'true'" });
    // GitHub skips a job when one that it needs was skipped.
    expect(deploy).toMatchObject({ needs: "build" });
    expect(deploy?.if).toBeUndefined();
  });
});
