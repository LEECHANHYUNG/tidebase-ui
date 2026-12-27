import { join } from "node:path";
import { startNext } from "@tidebase-ui/build/start-next";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    /** Where the last `next build` is served. */
    url: string;
  }
}

/** One server for every test file. */
export default async function start(project: TestProject) {
  const server = await startNext(join(import.meta.dirname, ".."), "start");
  project.provide("url", server.url);
  return server.stop;
}
