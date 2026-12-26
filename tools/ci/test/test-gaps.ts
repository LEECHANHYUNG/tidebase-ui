import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, globSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, relative } from "node:path";

/** The browser that each script has to use. */
const BROWSERS = { test: "chromium", "test:firefox": "firefox", "test:webkit": "webkit" };
/** Compares pictures, which exist for Chromium only, and only of what is in packages/. */
const VISUAL = { script: "test:visual", browser: "chromium", parent: "packages" };

/**
 * Finds tests that never run and scripts that are not there. Neither fails by itself:
 * Vitest passes over a file with another name, and Turborepo over a package without the script.
 */
export function findTestGaps(root: string): string[] {
  return globSync("{packages,apps,tools}/*/package.json", { cwd: root }).flatMap((manifest) => {
    const folder = dirname(manifest);
    const { scripts = {} } = JSON.parse(readFileSync(join(root, manifest), "utf8")) as {
      scripts?: Record<string, string>;
    };
    const gaps = scripts.typecheck ? [] : [`${folder} has no "typecheck" script`];
    const all = findTests(root, folder);
    const visual = all.filter((file) => /\.visual\.test\.[^/]+$/.test(file));
    gaps.push(...findVisualGaps(root, folder, scripts, visual));
    const tests = all.filter((file) => !visual.includes(file));
    if (tests.length === 0) return gaps;
    if (!scripts.test) return [...gaps, `${folder} has tests but no "test" script`];

    const listed = listTests(root, folder, scripts.test);
    for (const file of tests) {
      if (!listed.has(file)) gaps.push(`${file} is a test that never runs`);
    }

    // Vitest names the project of a browser test "browser (chromium)".
    const inBrowser = [...listed.keys()].filter((file) => listed.get(file)?.endsWith(")"));
    if (inBrowser.length === 0) return gaps;
    for (const [name, browser] of Object.entries(BROWSERS)) {
      const script = scripts[name];
      if (!script) {
        gaps.push(`${folder} has browser tests but no "${name}" script`);
        continue;
      }
      const projects = listTests(root, folder, script);
      for (const file of inBrowser) {
        if (projects.get(file)?.endsWith(`(${browser})`)) continue;
        gaps.push(`${file} does not run in ${browser} with "${name}"`);
      }
    }
    return gaps;
  });
}

/** Visual tests need one browser only, and must stay out of the scripts for all of them. */
function findVisualGaps(
  root: string,
  folder: string,
  scripts: Record<string, string>,
  tests: string[],
): string[] {
  if (tests.length === 0) return [];
  if (dirname(folder) !== VISUAL.parent) {
    return tests.map(
      (file) => `${file} never runs: "${VISUAL.script}" is for ${VISUAL.parent}/ only`,
    );
  }
  const script = scripts[VISUAL.script];
  if (!script) return [`${folder} has visual tests but no "${VISUAL.script}" script`];
  const listed = listTests(root, folder, script);
  const others = Object.keys(BROWSERS).flatMap((name) =>
    scripts[name] ? [{ name, projects: listTests(root, folder, scripts[name]) }] : [],
  );
  return tests.flatMap((file) => {
    const project = listed.get(file);
    const gaps = others
      .filter(({ projects }) => projects.has(file))
      .map(({ name }) => `${file} also runs with "${name}"`);
    if (project === undefined) gaps.push(`${file} is a test that never runs`);
    else if (!project.endsWith(`(${VISUAL.browser})`)) {
      gaps.push(`${file} does not run in ${VISUAL.browser} with "${VISUAL.script}"`);
    }
    return gaps;
  });
}

/** Files with a name that says they are tests. turbo.json has to list the same names. */
function findTests(root: string, folder: string): string[] {
  const files = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--deduplicate", folder],
    { cwd: root, encoding: "utf8" },
  );
  return files
    .split("\0")
    .filter((file) => /(^|[/._-])(test|spec)s?\.([^/]+\.)?[cm]?[jt]sx?$/i.test(file))
    .filter((file) => existsSync(join(root, file)));
}

/** The files that a script runs, as Vitest itself picks them, each with its project. */
function listTests(root: string, folder: string, script: string): Map<string, string> {
  const command = script.replace("vitest run", "vitest list --filesOnly --json");
  if (command === script) throw new Error(`${folder} has tests, but "${script}" runs no Vitest.`);
  const cwd = join(root, folder);
  const { TEST_BROWSER, ...env } = process.env;
  const { status, stdout, stderr } = spawnSync(command, {
    cwd,
    shell: true,
    env: { ...env, PATH: `${cwd}/node_modules/.bin:${env.PATH}` } as NodeJS.ProcessEnv,
    encoding: "utf8",
  });
  if (status !== 0) throw new Error(`Vitest could not list the tests of ${folder}:\n${stderr}`);
  const files = JSON.parse(stdout) as { file: string; projectName?: string }[];
  return new Map(
    files.map(({ file, projectName = "" }) => [relative(realpathSync(root), file), projectName]),
  );
}
