import type { fixtures } from "./fixture.tsx";

export interface MediaSettings {
  colorScheme?: "light" | "dark";
  forcedColors?: "active" | "none";
  reducedMotion?: "reduce" | "no-preference";
}

/** What the tests can ask of the browser from outside the page. See vitest.config.ts. */
declare module "vitest/browser" {
  interface BrowserCommands {
    renderOnServer: (name: keyof typeof fixtures) => Promise<string>;
    emulateMedia: (settings: MediaSettings) => Promise<void>;
    holdMouse: (selector: string, press: boolean) => Promise<void>;
    releaseMouse: () => Promise<void>;
    /** From one point of the page to another, in that many milliseconds. */
    glideMouse: (from: [number, number], to: [number, number], duration: number) => Promise<void>;
    /** At one place, or a few pixels beside it. */
    pressOften: (selector: string, times: number, isShaky?: boolean) => Promise<void>;
    pressAt: (x: number, y: number) => Promise<void>;
  }
}
