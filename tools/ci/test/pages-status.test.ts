import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";

const script = join(import.meta.dirname, "../src/pages-status.ts");

type Answer = [status: number, body: object];
let server: Server;
let folder: string;
let answers: { pages: Answer; repository: Answer };

beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), "tidebase-pages-"));
  server = createServer(({ url, headers }, response) => {
    const known: Record<string, Answer> = {
      "/repos/owner/name/pages": answers.pages,
      "/repos/owner/name": answers.repository,
    };
    const isAllowed = headers.authorization === "Bearer secret";
    const [status, body] = (isAllowed && known[url ?? ""]) || [401, { message: "Bad request" }];
    response.writeHead(status).end(JSON.stringify(body));
  }).listen(0);
  await once(server, "listening");
});
afterEach(() => {
  server.close();
  rmSync(folder, { recursive: true, force: true });
});

const off: Answer = [404, { message: "Not Found" }];

/** Runs the step as the workflow does. */
async function run(given: Partial<typeof answers>, api?: string) {
  answers = { pages: off, repository: [200, { has_pages: false }], ...given };
  const output = join(folder, "output");
  const summary = join(folder, "summary");
  for (const file of [output, summary]) writeFileSync(file, "");
  const step = spawn("node", [script], {
    env: {
      PATH: process.env.PATH,
      GITHUB_API_URL: api ?? `http://localhost:${(server.address() as AddressInfo).port}`,
      GITHUB_REPOSITORY: "owner/name",
      GITHUB_TOKEN: "secret",
      GITHUB_OUTPUT: output,
      GITHUB_STEP_SUMMARY: summary,
    } as unknown as NodeJS.ProcessEnv,
  });
  let errors = "";
  step.stderr.on("data", (chunk) => (errors += chunk));
  const [code] = await once(step, "close");
  return {
    code,
    errors,
    output: readFileSync(output, "utf8"),
    summary: readFileSync(summary, "utf8"),
  };
}

test("while Pages is off the step succeeds and says how to turn it on", async () => {
  const { code, output, summary } = await run({});
  expect(code).toBe(0);
  expect(output).toBe("is-on=false\n");
  expect(summary).toContain("Pages가 꺼져 있어 건너뜀");
  expect(summary).toContain("Settings > Pages");
});

test("once Pages is on, Storybook goes up without a change to the code", async () => {
  const { code, output } = await run({ pages: [200, { build_type: "workflow" }] });
  expect(code).toBe(0);
  expect(output).toBe("is-on=true\n");
});

test.each<[string, Partial<typeof answers>, RegExp]>([
  ["Pages takes its files from a branch", { pages: [200, { build_type: "legacy" }] }, /Source/],
  ["the token may not read Pages", { repository: [200, { has_pages: true }] }, /pages: read/],
  ["the token is refused", { pages: [403, { message: "Forbidden" }] }, /403.*Forbidden/],
  ["GitHub has a problem", { pages: [502, { message: "Bad gateway" }] }, /502/],
  ["the repository is not found", { repository: off }, /404/],
])("it fails and decides nothing when %s", async (_name, given, reason) => {
  const { code, output, errors } = await run(given);
  expect(code).not.toBe(0);
  expect(output).toBe("");
  expect(errors).toMatch(reason);
});

test("it fails and decides nothing when GitHub cannot be reached", async () => {
  const { code, output, errors } = await run({}, "http://localhost:9");
  expect(code).not.toBe(0);
  expect(output).toBe("");
  expect(errors).toContain("fetch failed");
});
