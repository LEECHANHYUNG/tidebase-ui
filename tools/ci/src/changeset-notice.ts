import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { report, warn } from "./report.ts";

const changeset = join(import.meta.dirname, "../../../node_modules/.bin/changeset");

/** Git writes names that are not English as "\353\262...", and Changesets does not know them. */
const PLAIN_NAMES = {
  GIT_CONFIG_COUNT: "1",
  GIT_CONFIG_KEY_0: "core.quotePath",
  GIT_CONFIG_VALUE_0: "false",
};

/**
 * Has a published package changed since `base` without a changeset that says how?
 * Throws when Changesets could not tell.
 */
export function isChangesetMissing(root: string, base: string): boolean {
  const folder = mkdtempSync(join(tmpdir(), "tidebase-changeset-"));
  const plan = join(folder, "plan.json");
  try {
    const { status, stdout, stderr } = spawnSync(
      changeset,
      // Without `--allow-no-changes` a missing changeset ends like any other error.
      ["status", "--since", base, "--allow-no-changes", "--output", plan],
      { cwd: root, env: { ...process.env, ...PLAIN_NAMES }, encoding: "utf8" },
    );
    if (status !== 0) throw new Error(`Changesets failed:\n${stdout}\n${stderr}`);
    // It writes the plan unless a changeset is missing.
    return !existsSync(plan);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const base = process.argv[2];
  if (!base) throw new Error("Name the branch to compare with, such as origin/main.");
  if (isChangesetMissing(process.cwd(), base)) {
    const problem = "공개할 패키지가 바뀌었는데 변경 설명 파일이 없습니다.";
    const remedy =
      "`pnpm changeset`을 실행해 무엇이 달라지는지 적고 함께 커밋하세요. 패키지를 쓰는 사람에게 달라지는 것이 없으면 `pnpm changeset --empty`를 실행하세요.";
    warn(problem, remedy);
    report(`### 변경 설명 파일\n\n**${problem}** ${remedy}`);
  } else {
    console.log("변경 설명 파일이 더 필요하지 않습니다.");
  }
}
