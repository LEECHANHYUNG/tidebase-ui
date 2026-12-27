import { type ReactNode, StrictMode } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, vi } from "vitest";
import "./commands.ts";

/** Holds what the test renders. New for every test. */
export let container: HTMLElement;
let root: Root | undefined;

beforeEach(() => {
  container = document.body.appendChild(document.createElement("div"));
});

afterEach(() => {
  root?.unmount();
  root = undefined;
  container.remove();
  vi.restoreAllMocks();
});

/** Renders, or renders again with other props. */
export function render(ui: ReactNode) {
  root ??= createRoot(container);
  root.render(<StrictMode>{ui}</StrictMode>);
}

/** Collects everything React and tidebase complain about from now on. */
export function watchProblems(): unknown[] {
  const problems: unknown[] = [];
  vi.spyOn(console, "error").mockImplementation((...args) => void problems.push(args));
  vi.spyOn(console, "warn").mockImplementation((...args) => void problems.push(args));
  return problems;
}

/** Takes over HTML from the server. Mismatches end up in the returned list. */
export function hydrate(html: string, ui: ReactNode): unknown[] {
  const problems = watchProblems();
  container.innerHTML = html;
  root = hydrateRoot(container, <StrictMode>{ui}</StrictMode>, {
    onRecoverableError: (error) => problems.push(error),
  });
  return problems;
}
