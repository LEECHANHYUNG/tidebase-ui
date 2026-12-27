import { spawnSync } from "node:child_process";
import {
  chmodSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { parse } from "yaml";
import { repository } from "./workspace.ts";

interface Step {
  id?: string;
  if?: string;
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
}
interface Job {
  if?: string;
  needs?: string | string[];
  permissions?: unknown;
  outputs?: Record<string, string>;
  strategy?: { matrix: { include: Record<string, string>[] } };
  steps: Step[];
}
interface Workflow {
  on: Record<string, unknown>;
  permissions: unknown;
  concurrency?: unknown;
  jobs: Record<string, Job>;
}

const read = (name: string) => readFileSync(join(repository, name), "utf8");
const workflows = globSync(".github/workflows/*.yml", { cwd: repository });
const checks = parse(read(".github/workflows/checks.yml")) as Workflow;
const { jobs } = checks;
const { "all-checks": last, ...others } = jobs;

test("all-checks waits for every other job and always runs", () => {
  expect([last?.needs ?? []].flat().sort()).toEqual(Object.keys(others).sort());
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

// A result stays with its commit, and another base makes it wrong: the pictures that a pull
// request changes, and whether it needs a changeset, depend on the branch below.
test("a pull request is checked again when its base changes", () => {
  const { types } = checks.on.pull_request as { types: string[] };
  expect(types.toSorted()).toEqual(["edited", "opened", "reopened", "synchronize"]);
});

// GitHub says "edited" for a new title as well. Leaving something out then would put a check
// that passed, or was skipped, over one that failed for the same commit.
test("no check looks at what happened to the pull request, to run less", () => {
  expect(Object.values(others).filter((job) => job.if !== undefined)).toEqual([]);
  const conditions = Object.values(jobs).flatMap(({ steps }) =>
    steps.flatMap((step) => step.if ?? []),
  );
  expect(new Set(conditions)).toEqual(
    new Set(["github.event_name == 'pull_request'", "failure()"]),
  );
  expect(read(".github/workflows/checks.yml")).not.toMatch(/event\.(action|changes)/);
});

test("the job that saves the build cache never puts the result of a check in it", () => {
  const saving = Object.values(jobs).filter(({ steps }) =>
    steps.some(({ uses }) => uses?.startsWith("actions/cache/save@")),
  );
  expect(saving).toHaveLength(1);
  const commands = saving[0]?.steps.flatMap(({ run }) => run ?? []);
  expect(commands).toEqual(["pnpm compare-builds", "pnpm build", "pnpm size"]);
});

test("every command that tests something runs for a pull request", () => {
  const { scripts } = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
  const commands = Object.values(jobs).flatMap(({ strategy, steps }) =>
    steps.flatMap(({ run = "" }) =>
      (strategy?.matrix.include ?? [{}]).map((values) =>
        run.replace(/\$\{\{ matrix\.(\w+) \}\}/g, (_, name: string) => values[name] ?? ""),
      ),
    ),
  );
  const tests = Object.keys(scripts).filter((name) => name.startsWith("test"));
  expect(tests).toContain("test:visual");
  expect(commands).toEqual(expect.arrayContaining(tests.map((name) => `pnpm ${name}`)));
});

test.each([
  ["trial", "apps/trial"],
  ["docs", "apps/docs"],
])("the job `%s` installs every browser that the tests in %s open", (name, folder) => {
  const opened = globSync("test/**/*.ts", { cwd: join(repository, folder) }).flatMap((file) => {
    const code = read(join(folder, file));
    const [, names = ""] = /import \{([^}]*)\} from "playwright"/.exec(code) ?? [];
    return names.match(/\b(chromium|firefox|webkit)\b/g) ?? [];
  });
  const installed = (jobs[name]?.steps ?? []).flatMap(({ run = "", with: inputs }) => {
    const [, names = ""] = /playwright install (.+)/.exec(run) ?? [];
    return [inputs?.browser, ...names.split(" ")];
  });
  expect(opened).toContain("chromium");
  expect(installed).toEqual(expect.arrayContaining([...new Set(opened)]));
});

describe("the job that compares pictures", () => {
  const steps = jobs.visual?.steps ?? [];
  const compares = steps.findIndex(({ run }) => run === "pnpm test:visual");
  const uploads = steps.filter(({ uses }) => uses?.startsWith("actions/upload-artifact@"));

  test("when it fails, it leaves the report and the new pictures behind", () => {
    expect(compares).toBeGreaterThan(-1);
    expect(steps.slice(compares + 1)).toEqual(uploads);
    expect(uploads.map((step) => step.if)).toEqual(["failure()", "failure()"]);
    expect(uploads.map((step) => step.with?.path)).toEqual([
      "packages/react/.vitest/index.html",
      "packages/react/.vitest/attachments/new",
    ]);
  });

  test("it does not put new pictures into the repository by itself", () => {
    expect(steps.map(({ run }) => run).filter(Boolean)).toEqual(["pnpm test:visual"]);
  });
});

test("a pull request that changes pictures waits for the approval of the owner", () => {
  const check = jobs.pictures?.steps.at(-1);
  expect(check).toMatchObject({
    if: "github.event_name == 'pull_request'",
    run: "node tools/ci/src/changed-pictures.ts",
    env: { HEAD_SHA: expect.stringContaining(" github.event.pull_request.head.sha ") },
  });
  // Any branch can be the base by the time that it runs again.
  expect(jobs.pictures?.steps[0]?.with).toMatchObject({ "fetch-depth": 0 });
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

describe("the workflow that commits pictures to a pull request", () => {
  const name = ".github/workflows/pictures.yml";
  const workflow = parse(read(name)) as Workflow;
  const { target, take, commit } = workflow.jobs;
  const placeholder = (expression: string) => `\${{ ${expression} }}`;
  const checkouts = (job?: Job) =>
    job?.steps.filter(({ uses }) => uses?.startsWith("actions/checkout@")) ?? [];

  test("it runs only when somebody asks for one pull request", () => {
    expect(Object.keys(workflow.on)).toEqual(["workflow_dispatch"]);
    const { inputs } = workflow.on.workflow_dispatch as { inputs: object };
    expect(Object.keys(inputs)).toEqual(["pull_request"]);
  });

  test("only the job that commits may write, and only to the files of the repository", () => {
    expect(Object.keys(workflow.jobs)).toEqual(["target", "take", "commit"]);
    expect(workflow.permissions).toEqual({});
    expect(target?.permissions).toEqual({ contents: "read", "pull-requests": "read" });
    expect(take?.permissions).toEqual({ contents: "read" });
    expect(commit?.permissions).toEqual({ contents: "write" });
    expect(read(name)).not.toMatch(/\bsecrets\b/);
  });

  test("the job that commits runs one script of main, and nothing of the pull request", () => {
    expect(commit?.steps.map(({ run, uses }) => run ?? uses?.split("@")[0])).toEqual([
      "actions/checkout",
      "actions/setup-node",
      "actions/download-artifact",
      "node tools/ci/src/commit-pictures.ts",
    ]);
    // Without a `ref` it is the commit of main that the workflow itself is from.
    expect(checkouts(commit)[0]?.with).toEqual({ "persist-credentials": false });
    const download = commit?.steps[2]?.with;
    expect(download).toEqual({ name: "pictures", path: `${placeholder("runner.temp")}/pictures` });
    expect(commit?.steps[3]?.env?.PICTURES).toBe(download?.path);
  });

  test("everything waits for the job that looks at the pull request, which is main's too", () => {
    expect(checkouts(target)[0]?.with).toEqual({ "persist-credentials": false });
    expect(target?.steps.at(-1)?.run).toBe("node tools/ci/src/picture-target.ts");
    expect(take).toMatchObject({ needs: "target" });
    expect(take?.if).toBeUndefined();
    expect(commit).toMatchObject({
      needs: ["target", "take"],
      if: "needs.take.outputs.has-pictures == 'true'",
    });
    // What says where to commit never comes from the job that runs the pull request.
    const env = Object.values(commit?.steps[3]?.env ?? {}).join();
    expect(env).toContain("needs.target.outputs.head");
    expect(env).not.toContain("needs.take");
  });

  test("the code of the pull request finds no credentials, and leaves nothing in the cache", () => {
    expect(checkouts(take).map((step) => step.with)).toEqual([
      { "persist-credentials": false, ref: placeholder("needs.target.outputs.merge") },
    ]);
    expect(take?.steps.filter(({ env }) => JSON.stringify(env ?? {}).includes("token"))).toEqual(
      [],
    );
    expect(workflow).toMatchObject({ "cache-mode": "none" });
    for (const job of Object.values(workflow.jobs)) {
      expect(job).not.toHaveProperty("cache-mode");
      for (const step of job.steps) {
        expect(step.uses ?? "").not.toMatch(/^(actions\/cache|\.\/)/);
        expect(step.with ?? {}).not.toHaveProperty("cache");
      }
    }
  });

  test("no step puts a value from outside into the shell", () => {
    for (const { steps } of Object.values(workflow.jobs)) {
      for (const { run = "" } of steps) expect(run).not.toContain("${{");
    }
  });

  test("two runs for one pull request take turns, and none is stopped halfway", () => {
    expect(workflow.concurrency).toEqual({
      group: `pictures-${placeholder("inputs.pull_request")}`,
    });
  });

  describe("after the comparison", () => {
    const step = take?.steps.find(({ id }) => id === "compare");
    let folder: string;
    beforeEach(() => {
      folder = mkdtempSync(join(tmpdir(), "tidebase-compare-"));
    });
    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    test.each([
      ["passes", 0, false, 0, ""],
      ["fails and leaves pictures", 1, true, 0, "has-pictures=true\n"],
      ["fails and leaves none", 1, false, 1, ""],
    ])("when it %s", (_name, status, hasPictures, code, output) => {
      const path = (file: string) => join(folder, file);
      writeFileSync(path("pnpm"), `#!/bin/sh\n[ "$*" = test:visual ] && exit ${status}\n`);
      chmodSync(path("pnpm"), 0o755);
      for (const file of ["output", "summary"]) writeFileSync(path(file), "");
      if (hasPictures) {
        mkdirSync(path("new/a"), { recursive: true });
        writeFileSync(path("new/a/b.png"), "");
      }
      const result = spawnSync("bash", ["-e", "-c", step?.run ?? "exit 9"], {
        cwd: folder,
        env: {
          ...process.env,
          PATH: `${folder}:${process.env.PATH}`,
          NEW_PICTURES: path("new"),
          GITHUB_OUTPUT: path("output"),
          GITHUB_STEP_SUMMARY: path("summary"),
        },
      });
      expect(result.status).toBe(code);
      expect(readFileSync(path("output"), "utf8")).toBe(output);
      // The job that commits says the rest.
      expect(readFileSync(path("summary"), "utf8") === "").toBe(hasPictures);
    });

    test("the pictures come from where the comparison puts them", () => {
      const upload = take?.steps.at(-1);
      expect(upload?.with).toMatchObject({ name: "pictures", path: step?.env?.NEW_PICTURES });
      const paths = jobs.visual?.steps.map((it) => it.with?.path);
      expect(paths).toContain(step?.env?.NEW_PICTURES);
    });
  });
});
