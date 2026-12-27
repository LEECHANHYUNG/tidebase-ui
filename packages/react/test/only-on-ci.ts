import os from "node:os";

/**
 * Another system draws letters a little differently, so every picture would differ there.
 * And where nothing says CI, Vitest saves a picture that is missing instead of failing.
 */
export default function onlyOnCi(): void {
  if (process.env.CI && os.platform() === "linux") return;
  throw new Error(
    "Pictures are compared on GitHub only, in Chromium on Linux. Nothing was compared or saved here. " +
      "Open a pull request, and see docs/adding-a-component.md for how to get new pictures.",
  );
}
