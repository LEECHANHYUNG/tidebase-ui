export interface Repository {
  /** Where GitHub answers, such as https://api.github.com. */
  api: string;
  /** Such as LEECHANHYUNG/tidebase-ui. */
  repository: string;
  token: string;
}

/** Reads something about the repository. Any answer but a good one is an error. */
export async function ask({ api, repository, token }: Repository, path: string): Promise<unknown> {
  const response = await fetch(`${api}/repos/${repository}/${path}`, {
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`GitHub이 ${response.status}로 답했습니다: ${await response.text()}`);
  }
  return response.json();
}

/** Throws if pictures must not go to this branch of a pull request. */
export function refuseBranch(branch: string, defaultBranch: string): void {
  if (branch === defaultBranch) {
    throw new Error(`\`${defaultBranch}\`에는 사진을 커밋하지 않습니다.`);
  }
  // GitHub would take the branch "refs/heads/main" for main when it is asked to commit there.
  if (branch.startsWith("refs/")) {
    throw new Error("이름이 `refs/`로 시작하는 브랜치에는 사진을 커밋하지 않습니다.");
  }
}
