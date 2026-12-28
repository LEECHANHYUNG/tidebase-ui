import { once } from "node:events";
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import { afterAll, beforeAll } from "vitest";

/** GitHub Pages serves a repository under its name. */
export const BASE = "/tidebase-ui/";
export const built = join(import.meta.dirname, "../storybook-static");
const types: Record<string, string> = {
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

/** Serves the built Storybook while the tests of a file run. `origin` is there once they do. */
export function serve() {
  const served = { origin: "" };
  let server: Server | undefined;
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
      response.writeHead(200, {
        "content-type": types[extname(file)] ?? "application/octet-stream",
      });
      createReadStream(file).pipe(response);
    }).listen(0);
    await once(server, "listening");
    served.origin = `http://localhost:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    server?.closeAllConnections();
    server?.close();
  });
  return served;
}
