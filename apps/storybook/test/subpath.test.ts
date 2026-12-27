import { once } from "node:events";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import { type Browser, chromium } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";

/** GitHub Pages serves a repository under its name. */
const BASE = "/tidebase-ui/";
const built = join(import.meta.dirname, "../storybook-static");
const types: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

let server: Server;
let browser: Browser;
let origin: string;

beforeAll(async () => {
  server = createServer(({ url = "/" }, response) => {
    const { pathname } = new URL(url, "http://localhost");
    const path = decodeURIComponent(pathname);
    const name = path.endsWith("/") ? `${path}index.html` : path;
    const file = join(built, name.slice(BASE.length));
    if (!name.startsWith(BASE) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(response);
  }).listen(0);
  await once(server, "listening");
  origin = `http://localhost:${(server.address() as AddressInfo).port}`;
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
});

test("the built Storybook works below the address of a repository", async () => {
  const page = await browser.newPage();
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("response", (response) => {
    if (!response.ok()) problems.push(`${response.status()} ${response.url()}`);
  });
  page.on("request", (request) => {
    const url = request.url();
    if (/^https?:/.test(url) && !url.startsWith(origin + BASE)) problems.push(url);
  });
  await page.goto(`${origin}${BASE}?path=/story/button--bold`);
  const story = page.frameLocator("#storybook-preview-iframe");
  const light = story.getByRole("region", { name: "light" }).getByRole("button", { name: "brand" });
  await light.waitFor();
  // The CSS arrived as well.
  expect(await light.evaluate((it) => getComputedStyle(it).borderRadius)).toBe("9999px");
  await page.getByText("Playground", { exact: true }).first().click();
  await story.getByRole("button", { name: "저장" }).first().waitFor();
  expect(problems).toEqual([]);
});
