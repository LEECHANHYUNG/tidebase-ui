import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { createWorkspace, type Workspace } from "./workspace.ts";

const script = join(import.meta.dirname, "../src/changed-pictures.ts");
const folder = "packages/react/test/__screenshots__/button.visual.test.tsx";
const LIGHT = `${folder}/looks-light-chromium-linux.png`;
const DARK = `${folder}/looks-dark-chromium-linux.png`;

interface Comment {
  body: string;
  author_association: string;
}
let workspace: Workspace;
let server: Server;
/** What GitHub knows about pull request 7. */
let comments: Comment[];
let asked: number;
let status: number;

beforeEach(async () => {
  [comments, asked, status] = [[], 0, 200];
  server = createServer(({ url, headers }, response) => {
    asked++;
    const { pathname, searchParams } = new URL(url!, "http://localhost");
    const isKnown =
      pathname === "/repos/owner/name/issues/7/comments" &&
      headers.authorization === "Bearer secret";
    const size = Number(searchParams.get("per_page"));
    const start = (Number(searchParams.get("page")) - 1) * size;
    response
      .writeHead(isKnown ? status : 404)
      .end(JSON.stringify(status === 200 ? comments.slice(start, start + size) : {}));
  }).listen(0);
  await once(server, "listening");

  workspace = createWorkspace();
  workspace.write(LIGHT, "light");
  workspace.write(DARK, "dark");
  commit();
  workspace.run("git", "switch", "--quiet", "--create", "feat/change");
});
afterEach(() => {
  server.close();
  workspace.dispose();
});

function commit() {
  workspace.run("git", "add", "--all");
  const author = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
  workspace.run("git", ...author, "commit", "--quiet", "--message", "test");
}

function change(files: Record<string, string>) {
  for (const [name, content] of Object.entries(files)) workspace.write(name, content);
  commit();
}

/** Runs the step as the workflow does. */
async function run(base = "main") {
  const step = spawn("node", [script, base], {
    cwd: workspace.root,
    env: {
      PATH: process.env.PATH,
      GITHUB_API_URL: `http://localhost:${(server.address() as AddressInfo).port}`,
      GITHUB_REPOSITORY: "owner/name",
      GITHUB_TOKEN: "secret",
      PULL_REQUEST: "7",
    } as unknown as NodeJS.ProcessEnv,
  });
  let output = "";
  for (const stream of [step.stdout, step.stderr]) stream.on("data", (text) => (output += text));
  const [code] = await once(step, "close");
  return { code, output, approval: /^기준 사진 확인: \w+$/m.exec(output)?.[0] ?? "" };
}

test("without a change to a picture there is nothing to approve", async () => {
  change({ "packages/react/src/index.js": "changed", "docs/design/summary-light.png": "new" });
  expect(await run()).toMatchObject({ code: 0, approval: "" });
  expect(asked).toBe(0);
});

test("new pictures need no approval", async () => {
  change({ [`${folder}/focus-light-chromium-linux.png`]: "new" });
  expect(await run()).toMatchObject({ code: 0, approval: "" });
  expect(asked).toBe(0);
});

test.each<[string, () => void, string]>([
  ["changed", () => change({ [LIGHT]: "other" }), LIGHT],
  [
    "deleted",
    () => {
      workspace.remove(DARK);
      commit();
    },
    DARK,
  ],
  [
    "renamed",
    () => {
      workspace.run("git", "mv", DARK, `${folder}/look-dark-chromium-linux.png`);
      commit();
    },
    DARK,
  ],
])("a picture that was there and is %s needs approval", async (_name, edit, picture) => {
  edit();
  const { code, output, approval } = await run();
  expect(code).toBe(1);
  expect(output).toContain(picture);
  expect(approval).not.toBe("");
});

test("the comment that it asks for, from the owner, lets the same pictures through", async () => {
  change({ [LIGHT]: "other" });
  const { approval } = await run();
  comments = [{ body: `${approval}\r\n`, author_association: "OWNER" }];
  expect((await run()).code).toBe(0);
  // More commits, and another base, do not matter as long as the pictures stay the same.
  change({ "packages/react/src/index.js": "changed" });
  expect((await run()).code).toBe(0);
});

test("the approval ends when a picture changes again", async () => {
  change({ [LIGHT]: "other" });
  comments = [{ body: (await run()).approval, author_association: "OWNER" }];
  change({ [LIGHT]: "yet another" });
  const again = await run();
  expect(again.code).toBe(1);
  expect(again.approval).not.toBe(comments[0]?.body);
  change({ [LIGHT]: "other", [DARK]: "other" });
  expect((await run()).code).toBe(1);
});

test.each<[string, (approval: string) => Comment]>([
  ["is from somebody else", (body) => ({ body, author_association: "CONTRIBUTOR" })],
  ["only quotes it", (body) => ({ body: `> ${body}`, author_association: "OWNER" })],
  [
    "asks the owner to write it",
    (body) => ({ body: `댓글로 남겨 주세요.\n\n${body}`, author_association: "OWNER" }),
  ],
])("a comment that %s approves nothing", async (_name, comment) => {
  change({ [LIGHT]: "other" });
  comments = [comment((await run()).approval)];
  expect((await run()).code).toBe(1);
});

test("the approval counts after a hundred other comments too", async () => {
  change({ [LIGHT]: "other" });
  const { approval } = await run();
  comments = Array.from({ length: 100 }, () => ({ body: "?", author_association: "OWNER" }));
  comments.push({ body: approval, author_association: "OWNER" });
  expect((await run()).code).toBe(0);
});

test("a pull request on top of another one answers for its own pictures only", async () => {
  change({ [LIGHT]: "other" });
  workspace.run("git", "switch", "--quiet", "--create", "feat/above");
  change({ "packages/react/src/index.js": "changed" });
  expect((await run("feat/change")).code).toBe(0);
  expect((await run("main")).code).toBe(1);
});

test("it fails, and does not let the pictures through, when it cannot tell", async () => {
  expect((await run("origin/nowhere")).code).not.toBe(0);
  change({ [LIGHT]: "other" });
  const { approval } = await run();
  comments = [{ body: approval, author_association: "OWNER" }];
  status = 403;
  const { code, output } = await run();
  expect(code).not.toBe(0);
  expect(output).toContain("403");
});

test("Git takes the pictures to compare with, and leaves the others alone", () => {
  const ignored = (name: string) => {
    workspace.write(name, "");
    return workspace.run("git", "status", "--porcelain", "--untracked-files=all", name) === "";
  };
  expect(ignored(`${folder}/focus-dark-chromium-linux.png`)).toBe(false);
  expect(ignored(`${folder}/focus-dark-chromium-darwin.png`)).toBe(true);
  expect(ignored("packages/react/test/__screenshots__/button.browser.test.tsx/a-1.png")).toBe(true);
  expect(ignored("packages/react/.vitest/attachments/new/a.png")).toBe(true);
  expect(ignored("packages/react/.vitest/index.html")).toBe(true);
});
