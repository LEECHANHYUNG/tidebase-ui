import { globSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { Reporter, TestModule, Vitest } from "vitest/node";
import { holdMouse, optimizeDeps, releaseMouse } from "./vitest.config.ts";

/** env.d.ts leaves out what code for the browser must not use. */
declare const process: { exitCode?: number };

declare module "vitest" {
  interface TaskMeta {
    /** The name of the picture that this test compares with. Set when the test runs. */
    picture?: string;
  }
}

/**
 * Fails a run that did not compare with every stored picture. Vitest passes over tests that
 * are skipped, and a picture that nothing compares any more hides that a component changed:
 * a new one under another name needs no approval, while deleting the old one does.
 */
class EveryPicture implements Reporter {
  private root = "";

  onInit(vitest: Vitest): void {
    this.root = vitest.config.root;
  }

  onTestRunEnd(modules: readonly TestModule[]): void {
    const compared = new Set<string>();
    const skipped: string[] = [];
    for (const { relativeModuleId: file, children } of modules) {
      const folder = join(dirname(file), "__screenshots__", basename(file));
      for (const test of children.allTests()) {
        if (test.result().state === "skipped") skipped.push(`${file} > ${test.fullName}`);
        const { picture } = test.meta();
        if (picture) compared.add(join(folder, `${picture}-chromium-linux.png`));
      }
    }
    const stored = globSync("test/**/__screenshots__/**/*-chromium-linux.png", { cwd: this.root });
    fail(
      "Nothing was compared with these pictures. Run their tests again, or delete the pictures:",
      stored.filter((path) => !compared.has(path)),
    );
    fail("These visual tests were skipped, so nothing shows what they look like:", skipped);
  }
}

function fail(reason: string, list: string[]): void {
  if (list.length === 0) return;
  console.error([reason, ...list.sort().map((name) => `- ${name}`), ""].join("\n"));
  process.exitCode = 1;
}

/**
 * Compares components with pictures of them. Apart from vitest.config.ts, because the
 * pictures are made and compared in one place only: Chromium on Linux, on GitHub.
 */
export default defineConfig({
  optimizeDeps,
  test: {
    name: "visual",
    include: ["test/**/*.visual.test.{ts,tsx}"],
    globalSetup: ["test/only-on-ci.ts"],
    setupFiles: ["test/setup.ts"],
    // One file with every picture that differs inside, to open without anything else.
    reporters: ["default", ["html", { singleFile: true }], new EveryPicture()],
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      // Two pixels for each one of CSS, like a phone. Thin lines show up better.
      provider: playwright({ contextOptions: { deviceScaleFactor: 2 } }),
      instances: [{ browser: "chromium", viewport: { width: 390, height: 664 } }],
      commands: { holdMouse, releaseMouse },
      expect: {
        toMatchScreenshot: {
          comparatorName: "pixelmatch",
          // Nothing may differ. By default a badge that gets a little darker still passes, and
          // so does any change at an edge that looks smoothed (`includeAA` compares those too).
          comparatorOptions: { threshold: 0, includeAA: true, allowedMismatchedPixels: 0 },
          resolveDiffPath,
        },
      },
    },
  },
});

/**
 * Vitest asks where to put "<picture>-reference" when there is nothing to compare with yet,
 * and "<picture>-actual" and "<picture>-diff" when there is. The first two are the new
 * picture. It goes where it would be in the repository, so that it only has to be copied.
 */
function resolveDiffPath(it: {
  arg: string;
  ext: string;
  root: string;
  attachmentsDir: string;
  testFileDirectory: string;
  testFileName: string;
  browserName: string;
  platform: string;
}): string {
  const picture = it.arg.replace(/-(reference|actual|diff)$/, "");
  return resolve(
    it.root,
    it.attachmentsDir,
    it.arg.endsWith("-diff") ? "diff" : "new/packages/react",
    it.testFileDirectory,
    "__screenshots__",
    it.testFileName,
    `${picture}-${it.browserName}-${it.platform}${it.ext}`,
  );
}
