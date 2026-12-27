import { globSync } from "node:fs";
import { join } from "node:path";
import { startNext } from "@tidebase-ui/build/start-next";
import { afterAll, beforeAll, expect, test } from "vitest";
import { open, useBrowser } from "./open";

const app = join(import.meta.dirname, "..");
const articles = globSync("*.mdx", { cwd: join(app, "content/docs") }).map(
  (name) => `/${name.replace(/\.mdx$/, "").replace(/^index$/, "")}`,
);
const checks = ["install", "examples", "unused/server", "unused/client", "menu", "csp"];

let server: Awaited<ReturnType<typeof startNext>>;
beforeAll(async () => {
  server = await startNext(app, "dev");
});
afterAll(() => server?.stop());
useBrowser();

// Only here React tells what differs between the HTML of the server and the page.
test.each([...articles, ...checks.map((name) => `/checks/${name}`)])(
  "%s hydrates without a warning while developing",
  async (path) => {
    const { problems, close } = await open(server.url + path);
    expect(problems).toEqual([]);
    await close();
  },
);
