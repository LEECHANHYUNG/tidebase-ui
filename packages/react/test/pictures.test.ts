import { existsSync, globSync, readFileSync } from "node:fs";
import os from "node:os";
import { basename, dirname, join } from "node:path";
import * as stable from "@tidebase-ui/react";
import * as experimental from "@tidebase-ui/react/experimental";
import { afterEach, expect, test, vi } from "vitest";
import onlyOnCi from "./only-on-ci.ts";

const find = (pattern: string) =>
  globSync(pattern, { cwd: import.meta.dirname }).map((name) => join(import.meta.dirname, name));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** The menu has no look of its own yet: ticket 17 takes it out. The provider never has one. */
const WITHOUT_PICTURE = ["Menu", "MenuContent", "MenuItem", "MenuTrigger", "MessagesProvider"];

test("every public component is in a picture", () => {
  const code = find("*.visual.test.tsx")
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  const missing = Object.keys({ ...stable, ...experimental })
    .filter((name) => /^[A-Z]/.test(name))
    .filter((name) => !new RegExp(`<${name}\\b`).test(code));
  expect(missing.sort()).toEqual(WITHOUT_PICTURE);
});

// picture.tsx finds single pictures that are left over, but only next to a test that runs.
test("no pictures are left of a test that is gone", () => {
  const folders = new Set(find("__screenshots__/*/*.png").map((file) => dirname(file)));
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
