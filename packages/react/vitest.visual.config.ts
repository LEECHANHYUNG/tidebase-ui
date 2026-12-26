import { resolve } from "node:path";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { holdMouse, optimizeDeps, releaseMouse } from "./vitest.config.ts";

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
    reporters: ["default", ["html", { singleFile: true }]],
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
