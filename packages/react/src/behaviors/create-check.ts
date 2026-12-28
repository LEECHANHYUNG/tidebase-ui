/** How long something can take to appear on the page before that looks like a mistake, in ms. */
export const PATIENCE = 1000;

/**
 * Says in the console what no type can see, each problem once. It waits before it looks,
 * because parts are mounted one after another, and in any order. In a build for production
 * nothing happens, and `findProblems` has to leave out its texts there by itself.
 */
export function createCheck(
  name: string,
  findProblems: () => string[],
  /** Goes along with the text, so that the browser can show where it is. */
  element: () => HTMLElement | undefined = () => undefined,
) {
  let checking: ReturnType<typeof setTimeout> | undefined;
  const reported = new Set<string>();
  return {
    later(delay = 0) {
      if (process.env.NODE_ENV === "production") return;
      clearTimeout(checking);
      checking = setTimeout(() => {
        for (const problem of findProblems()) {
          if (reported.has(problem)) continue;
          reported.add(problem);
          console.error(`${name}: ${problem}`, element() ?? "");
        }
      }, delay);
    },
    /** For when things are taken away, also one after another. */
    stop: () => clearTimeout(checking),
  };
}
