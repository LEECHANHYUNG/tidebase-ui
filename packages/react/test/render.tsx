import { type ReactNode, StrictMode, useEffect } from "react";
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
  // The next test is somebody else, and no second press of the same person.
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "F13" }));
});

/**
 * Renders, or renders again with other props. In strict mode, as in development, React runs
 * every effect twice. A page that is built for its users is not in it.
 */
export function render(ui: ReactNode, { isStrict = true } = {}) {
  root ??= createRoot(container);
  root.render(isStrict ? <StrictMode>{ui}</StrictMode> : ui);
}

/** Collects everything React and tidebase complain about from now on. */
export function watchProblems(): unknown[] {
  const problems: unknown[] = [];
  vi.spyOn(console, "error").mockImplementation((...args) => void problems.push(args));
  vi.spyOn(console, "warn").mockImplementation((...args) => void problems.push(args));
  return problems;
}

/** An effect of a parent runs after those of its children, and after React reported mismatches. */
function Hydrated({ onHydrated, children }: { onHydrated: () => void; children: ReactNode }) {
  useEffect(onHydrated, [onHydrated]);
  return children;
}

/**
 * Takes over HTML from the server, or else what is in the container already. Mismatches end
 * up in the returned list. `onHydrated` runs once the page reacts to the user.
 */
export function hydrate(html: string | undefined, ui: ReactNode, onHydrated = () => {}): unknown[] {
  const problems = watchProblems();
  if (html !== undefined) container.innerHTML = html;
  root = hydrateRoot(
    container,
    <StrictMode>
      <Hydrated onHydrated={onHydrated}>{ui}</Hydrated>
    </StrictMode>,
    { onRecoverableError: (error) => problems.push(error) },
  );
  return problems;
}

/** The same, once it is over. Before that the list is empty, even if there are mismatches. */
export async function hydrateFully(html: string, ui: ReactNode): Promise<unknown[]> {
  let problems: unknown[] = [];
  await new Promise<void>((done) => {
    problems = hydrate(html, ui, done);
  });
  return problems;
}
