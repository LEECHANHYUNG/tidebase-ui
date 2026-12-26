import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { report } from "./report.ts";

const turbo = join(import.meta.dirname, "../node_modules/.bin/turbo");

/**
 * What gets published. The others can never be compared: Next.js names files after a
 * random build id, and Storybook writes down the time.
 */
const PUBLISHED = "packages/*";

export interface Comparison {
  /** Were the cached files there before, or did this run have to make them first? */
  cacheWasReady: boolean;
  /** How many files were compared. */
  count: number;
  /** One line per file that is not the same. */
  differences: string[];
}

/** Builds from the cache and from nothing, and compares every file that gets published. */
export function compareBuilds(root: string): Comparison {
  const freshCache = mkdtempSync(join(tmpdir(), "tidebase-cache-"));
  try {
    const cacheWasReady = build(root).every(isHit);
    if (!build(root).every(isHit)) {
      throw new Error("The second build did not come from the cache, so nothing was compared.");
    }
    const cached = readBuilds(root);

    // `--force` would replace the entry in the cache, and with it the proof.
    if (build(root, "--cache-dir", freshCache).some(isHit)) {
      throw new Error("The fresh build came from a cache, so nothing was compared.");
    }
    const fresh = readBuilds(root);
    if (fresh.size === 0) throw new Error(`No build wrote anything to ${PUBLISHED}/dist.`);
    return { cacheWasReady, count: fresh.size, differences: findDifferences(cached, fresh) };
  } finally {
    rmSync(freshCache, { recursive: true, force: true });
  }
}

const isHit = (status: string) => status === "HIT";

/** Runs the builds and returns what Turborepo's cache had for each. */
function build(root: string, ...flags: string[]): string[] {
  const summaries = () => globSync(".turbo/runs/*.json", { cwd: root });
  const before = summaries();
  const { status, stdout, stderr } = spawnSync(
    turbo,
    [
      "run",
      "build",
      `--filter=./${PUBLISHED}`,
      "--summarize",
      "--output-logs=errors-only",
      ...flags,
    ],
    { cwd: root, encoding: "utf8" },
  );
  if (status !== 0) throw new Error(`The build failed:\n${stdout}\n${stderr}`);
  const summary = summaries().find((name) => !before.includes(name));
  if (!summary) throw new Error("Turborepo left no summary of the build.");
  const { tasks } = JSON.parse(readFileSync(join(root, summary), "utf8")) as {
    tasks: { task: string; cache: { status: string } }[];
  };
  rmSync(join(root, summary));
  const statuses = tasks.filter(({ task }) => task === "build").map(({ cache }) => cache.status);
  if (statuses.length === 0) throw new Error("Turborepo built nothing.");
  return statuses;
}

/** Every built file with a hash of its content. */
function readBuilds(root: string): Map<string, string> {
  const files = globSync(`${PUBLISHED}/dist`, { cwd: root }).flatMap((folder) =>
    readdirSync(join(root, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name)),
  );
  return new Map(
    files.map((file) => [
      file.slice(root.length + 1),
      createHash("sha256").update(readFileSync(file)).digest("hex"),
    ]),
  );
}

function findDifferences(cached: Map<string, string>, fresh: Map<string, string>): string[] {
  return [...new Set([...cached.keys(), ...fresh.keys()])].sort().flatMap((file) => {
    if (!fresh.has(file)) return [`${file}: 캐시를 쓴 빌드에만 있음`];
    if (!cached.has(file)) return [`${file}: 새로 만든 빌드에만 있음`];
    return cached.get(file) === fresh.get(file) ? [] : [`${file}: 내용이 다름`];
  });
}

if (import.meta.main) {
  const { cacheWasReady, count, differences } = compareBuilds(
    join(import.meta.dirname, "../../.."),
  );
  const origin = cacheWasReady ? "전에 만들어 둔 캐시" : "방금 만든 캐시(전에 만든 것이 없음)";
  if (differences.length === 0) {
    report(
      `캐시를 쓴 빌드와 새로 만든 빌드가 같습니다. 파일 ${count}개, ${origin}와 비교했습니다.`,
    );
  } else {
    report(
      [
        `캐시를 쓴 빌드와 새로 만든 빌드가 다릅니다. ${origin}와 비교했습니다.`,
        "",
        ...differences.map((line) => `- ${line}`),
        "",
        "빌드가 읽는 파일이나 환경 변수가 `turbo.json`에 빠졌거나, 빌드할 때마다 결과가 달라지는 코드가 있습니다.",
      ].join("\n"),
    );
    process.exitCode = 1;
  }
}
