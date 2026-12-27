import axe from "axe-core";
import { expect } from "vitest";

/** What axe finds right now, one line per problem. */
export async function findViolations(element: Element): Promise<string[]> {
  const { violations } = await axe.run(element, {
    // Off by default. WCAG 2.2 AA asks for 24 by 24 pixels, or enough space around it.
    rules: { "target-size": { enabled: true } },
  });
  return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`));
}

/** Call it again in every state worth checking. */
export async function expectAccessible(element: Element) {
  expect(await findViolations(element)).toEqual([]);
}
