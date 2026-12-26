import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { report } from "./report.ts";

export interface Change {
  path: string;
  isDeleted: boolean;
}

/**
 * The pictures to compare with that were there at `base` and are changed or gone since,
 * and an id that is different as soon as any of them changes again. New pictures do not count.
 */
export function findChangedPictures(root: string, base: string): { id: string; changes: Change[] } {
  const pictures = ":(glob)**/__screenshots__/**";
  const output = execFileSync(
    "git",
    ["diff", "--raw", "-z", "--no-abbrev", "--no-renames", `${base}...HEAD`, "--", pictures],
    { cwd: root, encoding: "utf8" },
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

/** Has the owner of the repository written a comment with exactly these words? */
export async function hasApproval(
  { api, repository, number, token }: PullRequest,
  words: string,
): Promise<boolean> {
  const size = 100;
  for (let page = 1; ; page++) {
    const response = await fetch(
      `${api}/repos/${repository}/issues/${number}/comments?per_page=${size}&page=${page}`,
      { headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` } },
    );
    if (!response.ok) {
      throw new Error(`GitHub이 ${response.status}로 답했습니다: ${await response.text()}`);
    }
    const comments = (await response.json()) as { body?: string; author_association: string }[];
    const isApproved = comments.some(
      ({ body, author_association: author }) => author === "OWNER" && body?.trim() === words,
    );
    if (isApproved || comments.length < size) return isApproved;
  }
}

if (import.meta.main) {
  const base = process.argv[2];
  // biome-ignore-start lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN, PULL_REQUEST } = process.env;
  // biome-ignore-end lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  if (!base || !GITHUB_API_URL || !GITHUB_REPOSITORY || !GITHUB_TOKEN || !PULL_REQUEST) {
    throw new Error("GitHub Actions의 PR 검사에서만 돌릴 수 있습니다.");
  }
  const { id, changes } = findChangedPictures(process.cwd(), base);
  const words = `기준 사진 확인: ${id}`;
  const list = changes.map(
    ({ path, isDeleted }) => `- ${isDeleted ? "지움" : "바꿈"}: \`${path}\``,
  );
  if (changes.length === 0) {
    console.log("이미 있던 기준 사진은 바뀌지 않았습니다.");
  } else if (
    await hasApproval(
      {
        api: GITHUB_API_URL,
        repository: GITHUB_REPOSITORY,
        number: PULL_REQUEST,
        token: GITHUB_TOKEN,
      },
      words,
    )
  ) {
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
