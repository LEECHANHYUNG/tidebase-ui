import { appendFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import { ask, type Repository, refuseBranch } from "./github.ts";
import { report } from "./report.ts";

export interface Target {
  branch: string;
  /** The commit that the branch is at. Pictures are committed on top of this one only. */
  head: string;
  /** What GitHub makes of the base and the head, and what the checks run with too. */
  merge: string;
}

interface PullRequest {
  state: string;
  mergeable: boolean | null;
  merge_commit_sha: string | null;
  /** Without a repository if that was deleted. */
  head: { ref: string; sha: string; repo: { full_name: string } | null };
}

/** Where the new pictures of a pull request go, or an error if they must not go there. */
export async function findTarget(
  repository: Repository,
  number: string,
  defaultBranch: string,
  pause = 2000,
): Promise<Target> {
  // It becomes a part of an address.
  if (!/^[1-9]\d{0,8}$/.test(number)) {
    throw new Error(`PR 번호가 숫자가 아닙니다: ${JSON.stringify(number)}`);
  }
  // GitHub works out in the background whether the two can be merged. Asking starts it.
  for (let tries = 0; tries < 15; tries++) {
    if (tries > 0) await setTimeout(pause);
    const { state, mergeable, merge_commit_sha, head } = (await ask(
      repository,
      `pulls/${number}`,
    )) as PullRequest;
    if (state !== "open") throw new Error(`PR #${number}은 열려 있지 않습니다.`);
    if (head.repo?.full_name !== repository.repository) {
      throw new Error(
        "이 저장소의 브랜치에서 연 PR만 됩니다. 포크의 PR에는 이 워크플로가 커밋하지 않습니다.",
      );
    }
    refuseBranch(head.ref, defaultBranch);
    if (mergeable === false) {
      throw new Error("base와 충돌합니다. 브랜치에서 충돌을 풀고 올린 뒤 다시 실행하세요.");
    }
    if (!mergeable || !merge_commit_sha) continue;
    const { parents } = (await ask(repository, `git/commits/${merge_commit_sha}`)) as {
      parents: { sha: string }[];
    };
    // Right after a push it can still be the merge of the commit before.
    if (parents[1]?.sha !== head.sha) continue;
    return { branch: head.ref, head: head.sha, merge: merge_commit_sha };
  }
  throw new Error("GitHub이 base와 합친 결과를 아직 만들지 못했습니다. 잠시 뒤 다시 실행하세요.");
}

if (import.meta.main) {
  // biome-ignore-start lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_OUTPUT, GITHUB_REF } =
    process.env;
  const { DEFAULT_BRANCH, PULL_REQUEST } = process.env;
  // biome-ignore-end lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  if (!GITHUB_API_URL || !GITHUB_REPOSITORY || !GITHUB_TOKEN || !GITHUB_OUTPUT) {
    throw new Error("GitHub Actions에서만 돌릴 수 있습니다.");
  }
  try {
    if (!DEFAULT_BRANCH || GITHUB_REF !== `refs/heads/${DEFAULT_BRANCH}`) {
      throw new Error("기본 브랜치의 워크플로로만 실행합니다. `--ref`를 빼고 다시 실행하세요.");
    }
    const { branch, head, merge } = await findTarget(
      { api: GITHUB_API_URL, repository: GITHUB_REPOSITORY, token: GITHUB_TOKEN },
      PULL_REQUEST ?? "",
      DEFAULT_BRANCH,
    );
    // The name of a branch has no line breaks, so it cannot add an output of its own.
    appendFileSync(GITHUB_OUTPUT, `branch=${branch}\nhead=${head}\nmerge=${merge}\n`);
  } catch (error) {
    report(`### 사진을 찍지 않았습니다\n\n${(error as Error).message}`);
    process.exitCode = 1;
  }
}
