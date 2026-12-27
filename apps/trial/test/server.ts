import { join } from "node:path";
import { startNext as start } from "@tidebase-ui/build/start-next";

/** Starts the app and waits until it answers. */
export const startNext = (mode: "dev" | "start") => start(join(import.meta.dirname, ".."), mode);
