import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { themeCookieName, themeScript, themeScriptHash } from "@tidebase-ui/react";
import { type Browser, chromium } from "playwright";
import { afterAll, beforeAll, expect, test } from "vitest";

// Next.js writes inline scripts of its own into a static page, so a policy with only our
// hash would stop them. This is what other static sites serve.
const styles = readFileSync(
  createRequire(import.meta.url).resolve("@tidebase-ui/react/styles.css"),
  "utf8",
);
const html = (script: string) => `<!doctype html>
<html lang="ko" data-theme="system">
  <head>
    <meta charset="utf-8" />
    <title>CSP</title>
    <link rel="icon" href="data:," />
    <link rel="stylesheet" href="/styles.css" />
    <script>${script}</script>
  </head>
  <body><p>CSP</p></body>
</html>`;

const pages: Record<string, string> = {
  "/": html(themeScript),
  "/changed": html(`${themeScript};`),
  "/other": html("document.documentElement.dataset.theme = 'dark'"),
};

let server: Server;
let browser: Browser;
let url: string;

beforeAll(async () => {
  server = createServer(({ url: path = "/" }, response) => {
    const isStyles = path === "/styles.css";
    response.writeHead(200, {
      "content-type": isStyles ? "text/css" : "text/html",
      "content-security-policy": `default-src 'none'; img-src data:; style-src 'self'; script-src '${themeScriptHash}'`,
    });
    response.end(isStyles ? styles : pages[path]);
  }).listen(0);
  await once(server, "listening");
  url = `http://localhost:${(server.address() as AddressInfo).port}`;
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  server?.closeAllConnections();
  server?.close();
});

async function open(path: string) {
  const context = await browser.newContext({ colorScheme: "light" });
  await context.addCookies([{ name: themeCookieName, value: "dark", url }]);
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("console", (message) => problems.push(message.text()));
  await page.goto(url + path);
  const { theme, scheme } = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    scheme: getComputedStyle(document.documentElement).colorScheme,
  }));
  await context.close();
  return { theme, scheme, problems };
}

test("under a strict policy with our hash, the script runs and nothing complains", async () => {
  expect(await open("/")).toEqual({ theme: "dark", scheme: "dark", problems: [] });
});

test.each(["/changed", "/other"])("any other script is stopped: %s", async (path) => {
  const { theme, scheme, problems } = await open(path);
  expect({ theme, scheme }).toEqual({ theme: "system", scheme: "light" });
  expect(problems.join()).toMatch(/Content Security Policy/);
});
