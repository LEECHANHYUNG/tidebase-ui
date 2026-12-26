import { spawn } from "node:child_process";
import { once } from "node:events";
import { type AddressInfo, createServer } from "node:net";
import { join } from "node:path";

const app = join(import.meta.dirname, "..");

async function freePort(): Promise<number> {
  const server = createServer().listen(0);
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  server.close();
  await once(server, "close");
  return port;
}

/** Starts the app and waits until it answers. */
export async function startNext(mode: "dev" | "start") {
  const port = await freePort();
  const next = spawn("node_modules/.bin/next", [mode, "-p", String(port)], { cwd: app });
  let output = "";
  next.stdout.on("data", (chunk) => (output += chunk));
  next.stderr.on("data", (chunk) => (output += chunk));

  const url = `http://localhost:${port}`;
  const giveUp = Date.now() + 60_000;
  for (;;) {
    if (next.exitCode !== null || Date.now() > giveUp) {
      next.kill();
      throw new Error(`next ${mode} did not start:\n${output}`);
    }
    if (
      await fetch(url).then(
        (response) => response.ok,
        () => false,
      )
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return {
    url,
    async stop() {
      next.kill();
      if (next.exitCode === null) await once(next, "exit");
    },
  };
}
