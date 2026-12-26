import { appendFileSync } from "node:fs";
import { report } from "./report.ts";

export interface Options {
  /** Where GitHub answers, such as https://api.github.com. */
  api: string;
  /** Such as LEECHANHYUNG/tidebase-ui. */
  repository: string;
  token: string;
}

/**
 * Can Storybook go to GitHub Pages? False only if Pages is off. Everything else that is in
 * the way is an error, so that nobody takes it for a setting.
 */
export async function isPagesOn({ api, repository, token }: Options): Promise<boolean> {
  const get = (path: string) =>
    fetch(`${api}/repos/${repository}${path}`, {
      headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` },
    });
  const pages = await get("/pages");
  if (pages.ok) {
    const { build_type: source } = (await pages.json()) as { build_type?: string };
    if (source === "workflow") return true;
    throw new Error(
      "Pages가 켜져 있지만 브랜치의 파일을 올리도록 설정돼 있습니다. Settings > Pages의 Source를 GitHub Actions로 바꾸세요.",
    );
  }
  if (pages.status !== 404) throw await unexpected(pages);

  // GitHub also answers 404 for what the token is not allowed to see.
  const about = await get("");
  if (!about.ok) throw await unexpected(about);
  const { has_pages: hasPages } = (await about.json()) as { has_pages?: boolean };
  if (hasPages !== false) {
    throw new Error("Pages의 설정을 읽지 못했습니다. 이 job에 `pages: read` 권한이 있는지 보세요.");
  }
  return false;
}

const unexpected = async (response: Response) =>
  new Error(`GitHub이 ${response.status}로 답했습니다: ${await response.text()}`);

if (import.meta.main) {
  // biome-ignore-start lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN, GITHUB_OUTPUT } = process.env;
  // biome-ignore-end lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  if (!GITHUB_API_URL || !GITHUB_REPOSITORY || !GITHUB_TOKEN || !GITHUB_OUTPUT) {
    throw new Error("GitHub Actions에서만 돌릴 수 있습니다.");
  }
  const isOn = await isPagesOn({
    api: GITHUB_API_URL,
    repository: GITHUB_REPOSITORY,
    token: GITHUB_TOKEN,
  });
  appendFileSync(GITHUB_OUTPUT, `is-on=${isOn}\n`);
  report(
    isOn
      ? "Pages가 켜져 있어 Storybook을 올립니다."
      : [
          "### Pages가 꺼져 있어 건너뜀",
          "",
          "Storybook을 올리지 않았습니다. 올리려면 다음을 차례로 합니다.",
          "",
          "1. 저장소의 Settings > Pages를 연다.",
          "2. Build and deployment의 Source를 GitHub Actions로 고른다.",
          "3. Actions > Storybook > Run workflow를 누른다. 다음에 main에 합칠 때도 저절로 올라간다.",
        ].join("\n"),
  );
}
