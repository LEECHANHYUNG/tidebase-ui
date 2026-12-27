import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Packs a package as publishing would, and lists what a product gets. For tests. */
export function packedFiles(cwd: string): string[] {
  const folder = mkdtempSync(join(tmpdir(), "tidebase-pack-"));
  try {
    const { error, stdout, stderr } = spawnSync(
      "pnpm",
      ["pack", "--json", "--pack-destination", folder],
      {
        cwd,
        encoding: "utf8",
      },
    );
    if (error) throw error;
    const { files } = JSON.parse(stdout) as { files?: { path: string }[] };
    if (!files) throw new Error(`pnpm could not pack ${cwd}:\n${stdout}\n${stderr}`);
    return files.map(({ path }) => path);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}
