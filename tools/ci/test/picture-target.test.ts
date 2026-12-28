import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { findTarget } from "../src/picture-target.ts";

const script = join(import.meta.dirname, "../src/picture-target.ts");

/** What GitHub knows about pull request 7. */
const open = {
  state: "open",
  mergeable: true as boolean | null,
  merge_commit_sha: "merge" as string | null,
  head: { ref: "feat/new", sha: "head", repo: { full_name: "owner/name" } as object | null },
};
let answers: object[];
let parents: { sha: string }[];
let asked: string[];
let server: Server;
let folder: string;

beforeEach(async () => {
  [answers, asked] = [[open], []];
  parents = [{ sha: "base" }, { sha: "head" }];
  folder = mkdtempSync(join(tmpdir(), "tidebase-target-"));
  server = createServer(({ url = "", headers }, response) => {
    asked.push(url);
    const answer = (status: number, body: object) =>
      response.writeHead(status).end(JSON.stringify(body));
    if (headers.authorization !== "Bearer secret") return answer(401, {});
    // The last answer stays.
    if (url === "/repos/owner/name/pulls/7") {
      return answer(200, (answers.length > 1 ? answers.shift() : answers[0]) ?? {});
    }
    if (url === "/repos/owner/name/git/commits/merge") return answer(200, { parents });
    return answer(404, { message: "Not Found" });
  }).listen(0);
  await once(server, "listening");
});
afterEach(() => {
  server.close();
  rmSync(folder, { recursive: true, force: true });
});

const api = () => `http://localhost:${(server.address() as AddressInfo).port}`;

/** Runs the step as the workflow does. */
async function run(env: Record<string, string> = {}) {
  const [output, summary] = [join(folder, "output"), join(folder, "summary")];
  for (const file of [output, summary]) writeFileSync(file, "");
  const step = spawn("node", [script], {
    env: {
      PATH: process.env.PATH,
      GITHUB_API_URL: api(),
      GITHUB_REPOSITORY: "owner/name",
      GITHUB_REF: "refs/heads/main",
      GITHUB_TOKEN: "secret",
      GITHUB_OUTPUT: output,
      GITHUB_STEP_SUMMARY: summary,
      DEFAULT_BRANCH: "main",
      PULL_REQUEST: "7",
      ...env,
    } as unknown as NodeJS.ProcessEnv,
  });
  const [code] = await once(step, "close");
  return { code, output: readFileSync(output, "utf8"), summary: readFileSync(summary, "utf8") };
}

test("a pull request from a branch of this repository gets pictures", async () => {
  expect(await run()).toMatchObject({
    code: 0,
    output: "branch=feat/new\nhead=head\nmerge=merge\n",
  });
});

const from = (head: object) => ({ ...open, head: { ...open.head, ...head } });

test.each<[string, object, RegExp]>([
  ["is closed", { ...open, state: "closed" }, /열려 있지 않습니다/],
  ["comes from a fork", from({ repo: { full_name: "other/name" } }), /포크/],
  ["comes from a repository that is gone", from({ repo: null }), /포크/],
  ["comes from the default branch", from({ ref: "main" }), /`main`에는/],
  ["comes from a branch that is easily taken for it", from({ ref: "refs/heads/main" }), /refs\//],
  ["is in conflict with its base", { ...open, mergeable: false }, /충돌/],
])("a pull request that %s gets none", async (_name, answer, reason) => {
  answers = [answer];
  const { code, output, summary } = await run();
  expect(code).toBe(1);
  expect(output).toBe("");
  expect(summary).toMatch(reason);
});

test.each(["", "0", "-1", "7/../8", "7?a", "7\n", "$(id)", "1".repeat(20)])(
  "%j is not the number of a pull request, and GitHub is not even asked",
  async (number) => {
    const { code, output, summary } = await run({ PULL_REQUEST: number });
    expect(code).toBe(1);
    expect(output).toBe("");
    expect(summary).toContain("PR 번호가 숫자가 아닙니다");
    expect(asked).toEqual([]);
  },
);

test.each(["refs/heads/feat/new", "refs/tags/main", ""])(
  "the workflow of %j does not run, only the one of the default branch",
  async (ref) => {
    const { code, output, summary } = await run({ GITHUB_REF: ref });
    expect(code).toBe(1);
    expect(output).toBe("");
    expect(summary).toContain("기본 브랜치의 워크플로로만");
    expect(asked).toEqual([]);
  },
);

test("it fails when GitHub does not know the pull request", async () => {
  const { code, output, summary } = await run({ PULL_REQUEST: "8" });
  expect(code).toBe(1);
  expect(output).toBe("");
  expect(summary).toContain("404");
});

test("it waits until GitHub has merged the pull request into its base", async () => {
  answers = [{ ...open, mergeable: null, merge_commit_sha: null }, open];
  expect(await run()).toMatchObject({ code: 0, output: expect.stringContaining("merge=merge\n") });
});

test("it does not take the merge of an earlier commit, and gives up at some point", async () => {
  parents = [{ sha: "base" }, { sha: "earlier" }];
  const repository = { api: api(), repository: "owner/name", token: "secret" };
  await expect(findTarget(repository, "7", "main", 0)).rejects.toThrow("아직 만들지 못했습니다");
});
