import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as wait } from "node:timers/promises";

const PIECES = 12;
const PAUSE = 30;

/**
 * Passes everything on, but hands out HTML a piece at a time, like a slow connection. The
 * browser then draws the page before all of it is there, which it never does on a fast
 * one: a theme that is set too late would go unnoticed.
 */
export async function startSlowProxy(target: string) {
  const server = createServer(async (request, response) => {
    const { cookie = "", accept = "*/*" } = request.headers;
    const answer = await fetch(target + request.url, { headers: { cookie, accept } });
    const body = Buffer.from(await answer.arrayBuffer());
    const passedOn = [...answer.headers].filter(
      ([name]) => !/^(content-encoding|content-length|transfer-encoding|connection)$/.test(name),
    );
    response.writeHead(answer.status, Object.fromEntries(passedOn));
    if (answer.headers.get("content-type")?.startsWith("text/html")) {
      const size = Math.ceil(body.length / PIECES);
      for (let start = 0; start < body.length && !response.destroyed; start += size) {
        response.write(body.subarray(start, start + size));
        await wait(PAUSE);
      }
      response.end();
    } else response.end(body);
  }).listen(0);
  await once(server, "listening");
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}`,
    async stop() {
      server.closeAllConnections();
      server.close();
      await once(server, "close");
    },
  };
}
