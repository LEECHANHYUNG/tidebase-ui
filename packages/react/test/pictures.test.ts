import { spawnSync } from "node:child_process";
import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import { basename, dirname, join } from "node:path";
import * as stable from "@tidebase-ui/react";
import * as experimental from "@tidebase-ui/react/experimental";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import onlyOnCi from "./only-on-ci.ts";

const find = (pattern: string) =>
  globSync(pattern, { cwd: import.meta.dirname }).map((name) => join(import.meta.dirname, name));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Ticket 17 adds the pictures of the menu and empties this list. */
const WITHOUT_PICTURE = [
  "Menu",
  "MenuCheckboxItem",
  "MenuContent",
  "MenuEmpty",
  "MenuGroup",
  "MenuItem",
  "MenuRadioGroup",
  "MenuRadioItem",
  "MenuSeparator",
  "MenuSub",
  "MenuSubTrigger",
  "MenuTrigger",
];

/** The components of `names` that no code draws. Being named in a comment is not enough. */
function findMissing(names: string[], code: string): string[] {
  // This also cuts code after a "//" in a text. That makes the test fail, not pass.
  const drawn = code.replaceAll(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
  return names.filter((name) => !new RegExp(`<${name}\\b`).test(drawn));
}

test("every public component is in a picture", () => {
  const code = find("**/*.visual.test.tsx")
    // The folders of pictures have the names of their tests.
    .filter((file) => !file.includes("__screenshots__"))
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  const components = Object.keys({ ...stable, ...experimental }).filter((it) => /^[A-Z]/.test(it));
  expect(findMissing(components, code).sort()).toEqual(WITHOUT_PICTURE);
});

test("a component that is only in a comment is not in a picture", () => {
  const code = `
    // <Card />
    /* <Icon>
       <Badge /> */
    <p>{/* <Input /> */}</p>
    <Button>Save</Button> // <Tabs />
  `;
  const names = ["Card", "Icon", "Badge", "Input", "Tabs"];
  expect(findMissing([...names, "Button"], code)).toEqual(names);
});

// vitest.visual.config.ts notices these as well, but only on GitHub.
test("no pictures are left of a test that is gone", () => {
  const folders = new Set(find("**/__screenshots__/*/*.png").map((file) => dirname(file)));
  const left = [...folders].filter(
    (folder) => !existsSync(join(folder, "../..", basename(folder))),
  );
  expect(left).toEqual([]);
});

test.each([
  ["on a Mac", "1", "darwin"],
  ["outside of CI", undefined, "linux"],
] as const)("%s nothing is compared, and it says so instead of passing", (_name, ci, platform) => {
  vi.stubEnv("CI", ci);
  vi.spyOn(os, "platform").mockReturnValue(platform);
  expect(onlyOnCi).toThrow("Pictures are compared on GitHub only");
});

test("on CI under Linux the comparison goes ahead", () => {
  vi.stubEnv("CI", "1");
  vi.spyOn(os, "platform").mockReturnValue("linux");
  expect(onlyOnCi).not.toThrow();
});

/** Runs small tests, which only say that they compare, the way the real ones are run. */
// Each test starts Vitest again, which can take longer than the usual 5 seconds on a slow CI.
describe("a run of the visual tests", { timeout: 30_000 }, () => {
  let root: string;
  const write = (name: string, content: string) => {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), content);
  };
  /** A test file, and the picture "looks" that is stored for it. */
  const add = (file: string, code: string) => {
    write(file, code);
    write(`${dirname(file)}/__screenshots__/${basename(file)}/looks-chromium-linux.png`, "");
  };
  const LOOKS = 'test("looks", ({ task }) => { task.meta.picture = "looks"; });';

  beforeEach(() => {
    root = mkdtempSync(join(os.tmpdir(), "tidebase-pictures-"));
    // The reporters of Vitest itself only write files that nobody reads here.
    write(
      "vitest.config.ts",
      `import visual from ${JSON.stringify(join(import.meta.dirname, "../vitest.visual.config.ts"))};
      const own = visual.test.reporters.filter((it) => typeof it === "object" && !Array.isArray(it));
      export default {
        test: { globals: true, include: visual.test.include, reporters: ["default", ...own] },
      };`,
    );
    add("test/fine.visual.test.ts", LOOKS);
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  function run() {
    const vitest = join(import.meta.dirname, "../node_modules/.bin/vitest");
    const { status, stdout, stderr } = spawnSync(vitest, ["run"], {
      cwd: root,
      encoding: "utf8",
      // The limit of the test cannot stop this call. Without its own it could wait forever.
      timeout: 25_000,
    });
    return { status, output: stdout + stderr };
  }

  test("passes when every stored picture was compared", () => {
    add("test/deep/fine.visual.test.ts", LOOKS);
    expect(run()).toMatchObject({ status: 0 });
  });

  test("fails for a stored picture that was not, whatever the reason", () => {
    const reasons = {
      "describe-skip": `describe.skip("all", () => { ${LOOKS} });`,
      "test-skip": LOOKS.replace("test(", "test.skip("),
      "skip-if": LOOKS.replace("test(", "test.skipIf(true)("),
      "skip-inside": 'test("looks", ({ skip }) => skip());',
      todo: 'test.todo("looks");',
      "commented-out": `// ${LOOKS}\ntest("other", () => {});`,
      "never-called": `if (Math.random() > 1) ${LOOKS}\ntest("other", () => {});`,
      renamed: LOOKS.replaceAll("looks", "look"),
      "deep/renamed": LOOKS.replaceAll("looks", "look"),
    };
    for (const [name, code] of Object.entries(reasons)) add(`test/${name}.visual.test.ts`, code);
    add("test/gone.visual.test.ts", LOOKS);
    rmSync(join(root, "test/gone.visual.test.ts"));

    const { status, output } = run();
    expect(status).toBe(1);
    const missed = output.match(/^- test\/.+\.png$/gm)?.map((line) => line.slice("- test/".length));
    expect(missed?.sort()).toEqual(
      [...Object.keys(reasons), "gone"]
        .map((name) => {
          const file = `${basename(name)}.visual.test.ts`;
          const folder = name.includes("/") ? `${dirname(name)}/` : "";
          return `${folder}__screenshots__/${file}/looks-chromium-linux.png`;
        })
        .sort(),
    );
  });

  test("fails for a skipped test that has no picture yet", () => {
    write("test/new.visual.test.ts", LOOKS.replace("test(", "test.skip("));
    const { status, output } = run();
    expect(status).toBe(1);
    expect(output).toContain("- test/new.visual.test.ts > looks");
  });
});
