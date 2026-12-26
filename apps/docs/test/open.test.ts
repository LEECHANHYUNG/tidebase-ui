import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { open, useBrowser } from "./open";

let server: Server;
let url: string;

/** A page, and a script of which only the start ever arrives. */
beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url === "/endless.js") {
      response.writeHead(200, { "content-type": "text/javascript" });
      response.write("// The rest never comes.");
      return;
    }
    response.writeHead(200, { "content-type": "text/html" });
    response.end("<!doctype html><link rel=icon href=data:,>");
  }).listen(0);
  await once(server, "listening");
  url = `http://localhost:${(server.address() as AddressInfo).port}/`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});
useBrowser();

/**
 * Opens the page, and then lets it ask for the script that is still on its way at the end.
 * As a worker, because Chromium tells about the script of a tag only once all of it is there.
 */
async function openEndless() {
  const opened = await open(url);
  const response = opened.page.waitForResponse(`${url}endless.js`);
  await opened.page.evaluate(() => {
    new Worker("/endless.js");
  });
  return { ...opened, endless: await response };
}

test("a page can close while a script is on its way, if nobody asked for the scripts", async () => {
  const { close, endless } = await openEndless();
  const unhandled: unknown[] = [];
  const note = (reason: unknown) => unhandled.push(reason);
  process.on("unhandledRejection", note);
  try {
    // Asked after anything that `open` asks, so it is also answered after that.
    const last = endless.text().catch(() => "never arrived");
    await close();
    expect(await last).toBe("never arrived");
    // Node reports a rejection before it gets to this.
    await new Promise((done) => setImmediate(done));
    expect(unhandled).toEqual([]);
  } finally {
    process.off("unhandledRejection", note);
  }
});

test("whoever asks for the scripts learns that one could not be read", async () => {
  const { close, readScripts } = await openEndless();
  const failure = expect(readScripts()).rejects.toThrow(/closed/);
  await close();
  await failure;
});
