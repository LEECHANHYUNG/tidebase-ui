import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { ask, type Repository, refuseBranch } from "./github.ts";
import { report } from "./report.ts";

export interface Picture {
  /** From the root of the repository, with "/". */
  path: string;
  contents: Buffer;
}

const NAME = String.raw`\w[\w.-]*`;
/** The only files that may be committed. */
const PICTURE = new RegExp(
  `^packages/react/test/(${NAME}/)*__screenshots__/${NAME}\\.visual\\.test\\.tsx?/${NAME}-chromium-linux\\.png$`,
);

// Far above what there is: 78 pictures, and the largest has 84 kB.
const MOST_PICTURES = 400;
const MOST_BYTES = 1_000_000;
const MOST_BYTES_TOGETHER = 20_000_000;

/** What is wrong with a file that should be a PNG, or undefined. */
export function findPngProblem(contents: Buffer): string | undefined {
  const signature = Buffer.from("\x89PNG\r\n\x1a\n", "latin1");
  if (!contents.subarray(0, signature.length).equals(signature)) return "PNG가 아닙니다";
  const types: string[] = [];
  let at = signature.length;
  while (types.at(-1) !== "IEND") {
    // A chunk is the length of its data, its type, the data and a checksum of the last two.
    if (at + 12 > contents.length) return "PNG가 중간에 끊겼습니다";
    const end = at + 8 + contents.readUInt32BE(at);
    if (end + 4 > contents.length) return "PNG가 중간에 끊겼습니다";
    if (crc32(contents.subarray(at + 4, end)) !== contents.readUInt32BE(end)) {
      return "PNG의 체크섬이 틀립니다";
    }
    types.push(contents.toString("latin1", at + 4, at + 8));
    at = end + 4;
  }
  if (at !== contents.length) return "PNG가 끝난 뒤에 다른 내용이 있습니다";
  // Vitest writes nothing else. Other chunks can hold any text.
  if (!/^IHDR( IDAT)+ IEND$/.test(types.join(" "))) return "PNG에 사진이 아닌 내용이 있습니다";
  return undefined;
}

/**
 * Reads the pictures that the job before left. Code of the pull request ran there, so there can
 * be anything. One file that is not a picture to compare with, and none of them is taken.
 */
export function readPictures(folder: string): Picture[] {
  const pictures: Picture[] = [];
  const problems: string[] = [];
  let [files, bytes] = [0, 0];

  const visit = (parent: string) => {
    for (const entry of readdirSync(join(folder, parent), { withFileTypes: true })) {
      const path = parent ? `${parent}/${entry.name}` : entry.name;
      // This does not follow links, so nothing outside of the folder is read.
      if (entry.isDirectory()) {
        visit(path);
        continue;
      }
      if (++files > MOST_PICTURES) throw new Error(`사진이 ${MOST_PICTURES}장보다 많습니다.`);
      const problem = add(path, entry.isFile());
      // Quoted, because a name can hold line breaks, and a line can be a command to GitHub.
      if (problem) problems.push(`- ${JSON.stringify(path)}: ${problem}`);
    }
  };
  const add = (path: string, isFile: boolean): string | undefined => {
    if (!isFile) return "보통 파일이 아닙니다";
    if (!PICTURE.test(path)) return "기준 사진의 자리가 아닙니다";
    const { size } = lstatSync(join(folder, path));
    if (size > MOST_BYTES) return `${MOST_BYTES / 1_000_000}MB보다 큽니다`;
    bytes += size;
    if (bytes > MOST_BYTES_TOGETHER) {
      throw new Error(`사진을 모두 더하면 ${MOST_BYTES_TOGETHER / 1_000_000}MB보다 큽니다.`);
    }
    const contents = readFileSync(join(folder, path));
    pictures.push({ path, contents });
    return findPngProblem(contents);
  };

  visit("");
  if (problems.length > 0) {
    throw new Error(["커밋할 수 없는 파일이 있어 모두 거절했습니다.", "", ...problems].join("\n"));
  }
  if (files === 0) throw new Error("찍은 사진이 하나도 없습니다.");
  return pictures.sort((a, b) => (a.path < b.path ? -1 : 1));
}

/** The id that Git gives to each file of a commit, by path. */
async function readTree(repository: Repository, commit: string): Promise<Map<string, string>> {
  const { tree, truncated } = (await ask(repository, `git/trees/${commit}?recursive=1`)) as {
    tree: { path: string; sha: string }[];
    truncated: boolean;
  };
  if (truncated) throw new Error("파일이 너무 많아 GitHub이 목록을 다 주지 않았습니다.");
  return new Map(tree.map(({ path, sha }) => [path, sha]));
}

const idOf = (contents: Buffer) =>
  createHash("sha1").update(`blob ${contents.length}\0`).update(contents).digest("hex");

/** Leaves out the pictures that the branch already has. */
export async function sortPictures(
  repository: Repository,
  { head, merge }: { head: string; merge: string },
  pictures: Picture[],
): Promise<{ added: Picture[]; changed: Picture[] }> {
  const branch = await readTree(repository, head);
  const merged = await readTree(repository, merge);
  // The base has another picture there. The commit would be in conflict with it, and GitHub
  // runs no checks for a pull request that has a conflict.
  const outdated = pictures.filter(({ path }) => branch.get(path) !== merged.get(path));
  if (outdated.length > 0) {
    throw new Error(
      [
        "브랜치를 만든 뒤 base에서 바뀐 사진입니다. base를 브랜치에 합쳐 올린 뒤 다시 실행하세요.",
        "",
        ...outdated.map(({ path }) => `- \`${path}\``),
      ].join("\n"),
    );
  }
  return {
    added: pictures.filter(({ path }) => !branch.has(path)),
    changed: pictures.filter(
      ({ path, contents }) => branch.has(path) && branch.get(path) !== idOf(contents),
    ),
  };
}

export interface Commit {
  /** Where GitHub answers to GraphQL, such as https://api.github.com/graphql. */
  graphql: string;
  branch: string;
  head: string;
  message: string;
  pictures: Picture[];
}

/** Commits on top of `head`. If the branch is somewhere else by now, GitHub refuses. */
export async function commitPictures(
  { repository, token }: Repository,
  { graphql, branch, head, message, pictures }: Commit,
): Promise<{ oid: string; url: string }> {
  const response = await fetch(graphql, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({
      query:
        "mutation ($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid url } } }",
      variables: {
        input: {
          branch: { repositoryNameWithOwner: repository, branchName: branch },
          expectedHeadOid: head,
          message: { headline: message },
          fileChanges: {
            additions: pictures.map(({ path, contents }) => ({
              path,
              contents: contents.toString("base64"),
            })),
          },
        },
      },
    }),
  });
  const text = await response.text();
  // GraphQL answers 200 for errors too.
  const { data, errors } = (response.ok ? JSON.parse(text) : { errors: text }) as {
    data?: { createCommitOnBranch?: { commit?: { oid: string; url: string } } };
    errors?: unknown;
  };
  const commit = data?.createCommitOnBranch?.commit;
  if (errors || !commit) {
    throw new Error(
      [
        "GitHub이 커밋을 받지 않았습니다. 그 사이 브랜치에 새 커밋이 올라왔으면 덮어쓰지 않습니다. 그 커밋까지 넣어 찍도록 다시 실행하세요.",
        "",
        `GitHub의 답(${response.status}): ${JSON.stringify(errors ?? text)}`,
      ].join("\n"),
    );
  }
  return commit;
}

const list = (title: string, pictures: Picture[]) =>
  pictures.length > 0
    ? [`#### ${title} ${pictures.length}장`, "", ...pictures.map((it) => `- \`${it.path}\``), ""]
    : [];

if (import.meta.main) {
  // biome-ignore-start lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  const { GITHUB_API_URL, GITHUB_GRAPHQL_URL, GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;
  const { BRANCH, DEFAULT_BRANCH, HEAD_SHA, MERGE_SHA, PICTURES, PULL_REQUEST } = process.env;
  // biome-ignore-end lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  if (!GITHUB_API_URL || !GITHUB_GRAPHQL_URL || !GITHUB_REPOSITORY || !GITHUB_TOKEN) {
    throw new Error("GitHub Actions에서만 돌릴 수 있습니다.");
  }
  if (!BRANCH || !DEFAULT_BRANCH || !HEAD_SHA || !MERGE_SHA || !PICTURES || !PULL_REQUEST) {
    throw new Error("어디에 무엇을 커밋할지 모릅니다. pictures.yml의 env를 보세요.");
  }
  const repository = { api: GITHUB_API_URL, repository: GITHUB_REPOSITORY, token: GITHUB_TOKEN };
  try {
    refuseBranch(BRANCH, DEFAULT_BRANCH);
    const pictures = readPictures(PICTURES);
    const { added, changed } = await sortPictures(
      repository,
      { head: HEAD_SHA, merge: MERGE_SHA },
      pictures,
    );
    if (added.length + changed.length === 0) {
      report("### 바꿀 사진 없음\n\n찍은 사진이 모두 브랜치에 있는 것과 같습니다.");
    } else {
      const counts = [
        ...(added.length > 0 ? [`${added.length}장 추가`] : []),
        ...(changed.length > 0 ? [`${changed.length}장 변경`] : []),
      ];
      const { oid, url } = await commitPictures(repository, {
        graphql: GITHUB_GRAPHQL_URL,
        branch: BRANCH,
        head: HEAD_SHA,
        message: `test: 기준 사진 ${counts.join(", ")}`,
        pictures: [...added, ...changed],
      });
      const approval =
        "**이미 있던 사진이 바뀌었으므로 관리자의 확인 댓글이 필요합니다.** 검사를 다시 돌리면 `Approval of changed pictures`가 남길 한 줄을 보여 줍니다. 이 PR에서 처음 더한 사진만 다시 찍었으면 필요하지 않습니다.";
      report(
        [
          `### 기준 사진 ${counts.join(", ")}`,
          "",
          `PR #${PULL_REQUEST}의 브랜치에 [${oid.slice(0, 7)}](${url})로 커밋했습니다.`,
          "",
          ...list("더한 사진", added),
          ...list("바뀐 사진", changed),
          ...(changed.length > 0 ? [approval, ""] : []),
          "#### 다음 할 일",
          "",
          "1. 브랜치에서 `git pull`로 받아 사진을 한 장씩 연다. 잘못 찍혔으면 이 커밋을 되돌린다.",
          "2. PR의 검사를 다시 돌린다. 이 커밋은 검사를 저절로 시작시키지 않는다. PR에서 `Approve workflows to run`을 누르거나, 아래를 실행한다.",
          "",
          "```bash",
          `gh pr close ${PULL_REQUEST} && gh pr reopen ${PULL_REQUEST}`,
          "```",
        ].join("\n"),
      );
    }
  } catch (error) {
    report(`### 사진을 커밋하지 않았습니다\n\n${(error as Error).message}`);
    process.exitCode = 1;
  }
}
