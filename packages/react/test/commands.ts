import type { fixtures } from "./fixture.tsx";

export interface MediaSettings {
  colorScheme?: "light" | "dark";
  forcedColors?: "active" | "none";
  reducedMotion?: "reduce" | "no-preference";
}

/** Something that a hand does, that many milliseconds after the first. */
export interface Input {
  after: number;
  /** Where the mouse or, only in Chromium, a finger presses. Without it a key is pressed. */
  at?: [x: number, y: number];
  /** Where the mouse lets go, if that is somewhere else. */
  to?: [x: number, y: number];
  by: "mouse" | "touch" | "Enter" | "Space" | "KeyA";
  /** How long it stays down. */
  hold?: number;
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
    /** Does not wait for the page between them, as a hand does not either. */
    pressOnTime: (inputs: Input[]) => Promise<void>;
  }
}
