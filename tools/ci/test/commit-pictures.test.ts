import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { findChangedPictures } from "../src/changed-pictures.ts";
import { findPngProblem, readPictures } from "../src/commit-pictures.ts";
import { createWorkspace, repository } from "./workspace.ts";

const script = join(import.meta.dirname, "../src/commit-pictures.ts");
const shots = "packages/react/test/__screenshots__/button.visual.test.tsx";
const LIGHT = `${shots}/looks-light-chromium-linux.png`;
const DARK = `${shots}/looks-dark-chromium-linux.png`;
const FOCUS = `${shots}/focus-light-chromium-linux.png`;

function chunk(type: string, data: Buffer | string = ""): Buffer {
  const body = Buffer.concat([Buffer.from(type), Buffer.from(data)]);
  const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  length.writeUInt32BE(body.length - 4);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, sum]);
}
const signature = Buffer.from("\x89PNG\r\n\x1a\n", "latin1");
const header = chunk("IHDR", Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0]));
/** One pixel in a shade of gray. */
const png = (shade: number, ...more: Buffer[]) =>
  Buffer.concat([
    signature,
    header,
    ...more,
    chunk("IDAT", deflateSync(Buffer.from([0, shade]))),
    chunk("IEND"),
  ]);

type Files = Record<string, Buffer>;
interface Input {
  branch: object;
  expectedHeadOid: string;
  message: object;
  fileChanges: { additions: { path: string; contents: string }[] };
}
let folder: string;
let server: Server;
/** What is on the branch, and in its merge with the base. */
let trees: Record<string, Files>;
let truncated: boolean;
/** Where the branch is by the time of the commit. */
let tip: string;
let committed: Input[];

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "tidebase-pictures-"));
  mkdirSync(join(folder, "new"));
  const files = { [LIGHT]: png(1), [DARK]: png(2) };
  [trees, truncated, tip, committed] = [{ head: files, merge: files }, false, "head", []];
  server = createServer(async (request, response) => {
    const answer = (status: number, body: object) =>
      response.writeHead(status).end(JSON.stringify(body));
    if (request.headers.authorization !== "Bearer secret") return answer(401, {});
    const [, commit = ""] =
      /^\/repos\/owner\/name\/git\/trees\/(\w+)\?recursive=1$/.exec(request.url ?? "") ?? [];
    if (trees[commit]) {
      const tree = Object.entries(trees[commit]).map(([path, contents]) => ({
        path,
        sha: createHash("sha1").update(`blob ${contents.length}\0`).update(contents).digest("hex"),
      }));
      return answer(200, { tree, truncated });
    }
    if (request.url !== "/graphql" || request.method !== "POST") return answer(404, {});
    let body = "";
    for await (const text of request) body += text;
    const { input } = (JSON.parse(body) as { variables: { input: Input } }).variables;
    if (input.expectedHeadOid !== tip) {
      return answer(200, {
        data: { createCommitOnBranch: null },
        errors: [{ type: "STALE_DATA", message: `Expected branch to point to ${tip}` }],
      });
    }
    committed.push(input);
    const commitMade = {
      oid: "0123456789",
      url: "https://github.com/owner/name/commit/0123456789",
    };
    return answer(200, { data: { createCommitOnBranch: { commit: commitMade } } });
  }).listen(0);
  await once(server, "listening");
});
afterEach(() => {
  server.close();
  rmSync(folder, { recursive: true, force: true });
});

/** Leaves a file behind, as the job that takes pictures does. */
function take(path: string, contents: Buffer | string) {
  mkdirSync(dirname(join(folder, "new", path)), { recursive: true });
  writeFileSync(join(folder, "new", path), contents);
}

/** Runs the step as the workflow does. */
async function run(env: Record<string, string> = {}) {
  const url = `http://localhost:${(server.address() as AddressInfo).port}`;
  const summary = join(folder, "summary");
  writeFileSync(summary, "");
  const step = spawn("node", [script], {
    env: {
      PATH: process.env.PATH,
      GITHUB_API_URL: url,
      GITHUB_GRAPHQL_URL: `${url}/graphql`,
      GITHUB_REPOSITORY: "owner/name",
      GITHUB_TOKEN: "secret",
      GITHUB_STEP_SUMMARY: summary,
      BRANCH: "feat/new",
      DEFAULT_BRANCH: "main",
      HEAD_SHA: "head",
      MERGE_SHA: "merge",
      PICTURES: join(folder, "new"),
      PULL_REQUEST: "7",
      ...env,
    } as unknown as NodeJS.ProcessEnv,
  });
  let output = "";
  for (const stream of [step.stdout, step.stderr]) stream.on("data", (text) => (output += text));
  const [code] = await once(step, "close");
  return { code, output, summary: readFileSync(summary, "utf8") };
}

test("it commits new and changed pictures, and leaves out those that are the same", async () => {
  take(FOCUS, png(3));
  take(LIGHT, png(4));
  take(DARK, png(2));
  expect((await run()).code).toBe(0);
  expect(committed).toEqual([
    {
      branch: { repositoryNameWithOwner: "owner/name", branchName: "feat/new" },
      expectedHeadOid: "head",
      message: { headline: "test: 기준 사진 1장 추가, 1장 변경" },
      fileChanges: {
        additions: [
          { path: FOCUS, contents: png(3).toString("base64") },
          { path: LIGHT, contents: png(4).toString("base64") },
        ],
      },
    },
  ]);
});

test("the page of the run lists both kinds apart, and says what to do next", async () => {
  take(FOCUS, png(3));
  take(LIGHT, png(4));
  const { summary } = await run();
  const [, added = "", changed = ""] =
    /더한 사진 1장([^#]*)#### 바뀐 사진 1장([^#]*)/.exec(summary) ?? [];
  expect(added).toContain(FOCUS);
  expect(changed).toContain(LIGHT);
  expect(changed).not.toContain(FOCUS);
  expect(summary).toContain("관리자의 확인 댓글이 필요합니다");
  expect(summary).toContain("Approve workflows to run");
  expect(summary).toContain("gh pr close 7 && gh pr reopen 7");
});

test("new pictures alone need no approval", async () => {
  take(FOCUS, png(3));
  const { summary } = await run();
  expect(committed[0]?.message).toEqual({ headline: "test: 기준 사진 1장 추가" });
  expect(summary).not.toContain("바뀐 사진");
  expect(summary).not.toContain("관리자의 확인");
});

test("there is no commit when every picture is the same", async () => {
  take(LIGHT, png(1));
  const { code, summary } = await run();
  expect(code).toBe(0);
  expect(summary).toContain("바꿀 사진 없음");
  expect(committed).toEqual([]);
});

test("a commit that somebody pushed in the meantime stays", async () => {
  take(FOCUS, png(3));
  tip = "newer";
  const { code, summary } = await run();
  expect(code).toBe(1);
  expect(committed).toEqual([]);
  expect(summary).toContain("다시 실행하세요");
  expect(summary).toContain("Expected branch to point to newer");
});

test.each(["main", "refs/heads/main"])("nothing is committed to %s", async (branch) => {
  take(FOCUS, png(3));
  const { code, summary } = await run({ BRANCH: branch });
  expect(code).toBe(1);
  expect(summary).toContain("커밋하지 않습니다");
  expect(committed).toEqual([]);
});

test("it asks to merge the base first when that has another picture by now", async () => {
  trees.merge = { ...trees.head, [LIGHT]: png(9) };
  take(LIGHT, png(4));
  const { code, summary } = await run();
  expect(code).toBe(1);
  expect(summary).toContain("base를 브랜치에 합쳐");
  expect(summary).toContain(LIGHT);
  expect(committed).toEqual([]);
});

test.each<[string, () => void]>([
  ["GitHub leaves out a part of the files", () => (truncated = true)],
  ["GitHub does not know the commit", () => delete trees.head],
  [
    "the job before left no picture",
    () => rmSync(join(folder, "new/packages"), { recursive: true }),
  ],
])("it fails and commits nothing when %s", async (_name, prepare) => {
  take(FOCUS, png(3));
  prepare();
  expect((await run()).code).toBe(1);
  expect(committed).toEqual([]);
});

test.each([
  ".github/workflows/checks.yml",
  "packages/react/src/button.tsx",
  "packages/react/test/button.visual.test.tsx",
  "looks-light-chromium-linux.png",
  "docs/design/list-dark.png",
  "packages/tokens/test/__screenshots__/a.visual.test.tsx/a-chromium-linux.png",
  "packages/react/test/__screenshots__/a-chromium-linux.png",
  "packages/react/test/__screenshots__/button.browser.test.tsx/a-chromium-linux.png",
  `${shots}/looks-light-chromium-darwin.png`,
  `${shots}/looks-light-chromium-linux.png.js`,
  `${shots}/.hidden-chromium-linux.png`,
  `${shots}/a/looks-light-chromium-linux.png`,
  `${shots}/a\n::error::b-chromium-linux.png`,
])("one file at %j, and nothing is committed", async (path) => {
  take(FOCUS, png(3));
  take(path, png(3));
  const { code, output, summary } = await run();
  expect(code).toBe(1);
  expect(summary).toContain("모두 거절했습니다");
  expect(summary).toContain(JSON.stringify(path));
  // GitHub follows a line that starts like this.
  expect(output).not.toMatch(/^::/m);
  expect(committed).toEqual([]);
});

test.each<[string, string]>([
  ["a file", "secret"],
  ["a folder", ""],
])("a link to %s is not followed, and nothing is committed", async (_name, target) => {
  take(FOCUS, png(3));
  writeFileSync(join(folder, "secret"), png(5));
  symlinkSync(join(folder, target), join(folder, "new", LIGHT));
  const { code, summary } = await run();
  expect(code).toBe(1);
  expect(summary).toContain("보통 파일이 아닙니다");
  expect(committed).toEqual([]);
});

test.each<[string, Buffer]>([
  ["is text", Buffer.from("#!/bin/sh")],
  ["is empty", Buffer.alloc(0)],
  ["only starts like a picture", Buffer.concat([signature, Buffer.from("#!/bin/sh")])],
  ["stops in the middle", png(1).subarray(0, -4)],
  ["goes on after its end", Buffer.concat([png(1), Buffer.from("more")])],
  ["has a wrong checksum", Buffer.from(png(1)).fill(9, 20, 21)],
  ["holds a text besides the picture", png(1, chunk("tEXt", "Comment\0anything"))],
  ["holds no picture", Buffer.concat([signature, header, chunk("IEND")])],
])("nothing is committed when one file %s", async (_name, contents) => {
  take(FOCUS, png(3));
  take(LIGHT, contents);
  const { code, summary } = await run();
  expect(code).toBe(1);
  expect(summary).toContain("PNG");
  expect(committed).toEqual([]);
});

describe("how much it takes", () => {
  test("a picture may not be larger than 1 MB", () => {
    take(LIGHT, Buffer.alloc(1_000_001));
    expect(() => readPictures(join(folder, "new"))).toThrow("1MB보다 큽니다");
  });

  test("all of them together may not be larger than 20 MB", () => {
    for (let i = 0; i < 21; i++) take(`${shots}/a${i}-chromium-linux.png`, Buffer.alloc(1_000_000));
    expect(() => readPictures(join(folder, "new"))).toThrow("20MB보다 큽니다");
  });

  test("there may not be more than 400", () => {
    for (let i = 0; i < 401; i++) take(`${shots}/a${i}-chromium-linux.png`, png(1));
    expect(() => readPictures(join(folder, "new"))).toThrow("400장보다 많습니다");
  });
});

test("every picture that is in the repository now could have been committed like this", () => {
  const pictures = globSync("packages/react/test/**/__screenshots__/**/*.png", { cwd: repository });
  expect(pictures.length).toBeGreaterThan(0);
  for (const path of pictures) {
    const contents = readFileSync(join(repository, path));
    expect(findPngProblem(contents), path).toBeUndefined();
    take(path, contents);
  }
  expect(readPictures(join(folder, "new"))).toHaveLength(pictures.length);
});

test("a picture that it changes waits for the owner like any other, and a new one does not", async () => {
  take(FOCUS, png(3));
  take(LIGHT, png(4));
  await run();
  const workspace = createWorkspace();
  const commit = (files: { path: string; contents: Buffer }[]) => {
    for (const { path, contents } of files) {
      mkdirSync(dirname(workspace.path(path)), { recursive: true });
      writeFileSync(workspace.path(path), contents);
    }
    workspace.run("git", "add", "--all");
    const author = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
    workspace.run("git", ...author, "commit", "--quiet", "--message", "test");
  };
  commit(Object.entries(trees.head ?? {}).map(([path, contents]) => ({ path, contents })));
  workspace.run("git", "switch", "--quiet", "--create", "feat/new");
  const additions = committed[0]?.fileChanges.additions ?? [];
  commit(additions.map((it) => ({ ...it, contents: Buffer.from(it.contents, "base64") })));
  const { changes } = findChangedPictures(workspace.root, "main", "feat/new");
  workspace.dispose();
  expect(changes).toEqual([{ path: LIGHT, isDeleted: false }]);
});
