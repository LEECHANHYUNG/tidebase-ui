import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { report } from "./report.ts";

export interface Change {
  path: string;
  isDeleted: boolean;
}

/**
 * The pictures to compare with that are in `base` and that merging `head` would change or delete,
 * and an id that is different as soon as any of them changes again. New pictures do not count.
 *
 * It merges by itself instead of looking at what is checked out. In a run from before the base
 * changed that is a merge into the old base, which can hide a change that `head` still brings.
 */
export function findChangedPictures(
  root: string,
  base: string,
  head: string,
): { id: string; changes: Change[] } {
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
  // Fails when the two conflict.
  const merged = git("merge-tree", "--write-tree", "--no-messages", base, head).trim();
  const pictures = ":(glob)**/__screenshots__/**";
  const output = git(
    ...["diff", "--raw", "-z", "--no-abbrev", "--no-renames", base, merged, "--", pictures],
  );
  const hash = createHash("sha256");
  const changes: Change[] = [];
  // Each file is ":<old mode> <new mode> <old content> <new content> <status>" and its path.
  const files = output.matchAll(/:\S+ \S+ (\S+ \S+) (\w)\0([^\0]+)\0/g);
  for (const [, contents, status, path = ""] of files) {
    if (status === "A") continue;
    hash.update(`${contents} ${path}\0`);
    changes.push({ path, isDeleted: status === "D" });
  }
  return { id: hash.digest("hex").slice(0, 12), changes };
}

export interface PullRequest {
  /** Where GitHub answers, such as https://api.github.com. */
  api: string;
  /** Such as LEECHANHYUNG/tidebase-ui. */
  repository: string;
  number: string;
  token: string;
}

async function ask({ api, repository, token }: PullRequest, path: string): Promise<unknown> {
  const response = await fetch(`${api}/repos/${repository}/${path}`, {
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`GitHub이 ${response.status}로 답했습니다: ${await response.text()}`);
  }
  return response.json();
}

/**
 * The branch that the pull request would be merged into now. The event does not tell: a run that
 * runs again still has the event, and the base, that it started with.
 */
export async function findBase(pullRequest: PullRequest): Promise<string> {
  const { base } = (await ask(pullRequest, `pulls/${pullRequest.number}`)) as {
    base?: { ref?: string };
  };
  if (!base?.ref) throw new Error("GitHub의 답에 PR의 base가 없습니다.");
  // The full name, because a tag can be called origin/main too and would come first.
  return `refs/remotes/origin/${base.ref}`;
}

/** Has the owner of the repository written a comment with exactly these words? */
export async function hasApproval(pullRequest: PullRequest, words: string): Promise<boolean> {
  const size = 100;
  for (let page = 1; ; page++) {
    const comments = (await ask(
      pullRequest,
      `issues/${pullRequest.number}/comments?per_page=${size}&page=${page}`,
    )) as { body?: string; author_association: string }[];
    const isApproved = comments.some(
      ({ body, author_association: author }) => author === "OWNER" && body?.trim() === words,
    );
    if (isApproved || comments.length < size) return isApproved;
  }
}

if (import.meta.main) {
  // biome-ignore-start lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN, HEAD_SHA, PULL_REQUEST } = process.env;
  // biome-ignore-end lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  if (!GITHUB_API_URL || !GITHUB_REPOSITORY || !GITHUB_TOKEN || !HEAD_SHA || !PULL_REQUEST) {
    throw new Error("GitHub Actions의 PR 검사에서만 돌릴 수 있습니다.");
  }
  const pullRequest = {
    api: GITHUB_API_URL,
    repository: GITHUB_REPOSITORY,
    number: PULL_REQUEST,
    token: GITHUB_TOKEN,
  };
  const base = await findBase(pullRequest);
  const { id, changes } = findChangedPictures(process.cwd(), base, HEAD_SHA);
  const words = `기준 사진 확인: ${id}`;
  const list = changes.map(
    ({ path, isDeleted }) => `- ${isDeleted ? "지움" : "바꿈"}: \`${path}\``,
  );
  if (changes.length === 0) {
    console.log("이미 있던 기준 사진은 바뀌지 않았습니다.");
  } else if (await hasApproval(pullRequest, words)) {
    report(["### 관리자가 확인한 기준 사진", "", ...list].join("\n"));
  } else {
    report(
      [
        "### 이미 있던 기준 사진이 바뀌었습니다",
        "",
        ...list,
        "",
        "관리자가 PR의 Files changed에서 사진을 보고, 맞으면 아래 한 줄만 PR에 댓글로 남긴 뒤 이 검사를 다시 돌립니다. 사진이 또 바뀌면 글자가 달라져 다시 확인해야 합니다.",
        "",
        "```text",
        words,
        "```",
      ].join("\n"),
    );
    process.exitCode = 1;
  }
}
