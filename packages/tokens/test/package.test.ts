import { join } from "node:path";
import { packedFiles } from "@tidebase-ui/build/packed-files";
import { expect, test } from "vitest";

test("it can be packed, with its code, types and CSS", () => {
  const files = packedFiles(join(import.meta.dirname, ".."));
  expect(files).toEqual(
    expect.arrayContaining(["dist/index.js", "dist/index.d.ts", "dist/tokens.css"]),
  );
  expect(files.filter((name) => !name.startsWith("dist/")).sort()).toEqual([
    "LICENSE",
    "package.json",
  ]);
});
