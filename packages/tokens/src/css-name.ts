/**
 * The CSS variable of a token. `color.bg.brand.bold.default` is the resting state of
 * `bold`, so it becomes `tide-color-bg-brand-bold` next to `tide-color-bg-brand-bold-hover`.
 */
export function cssName(_value: string | null, path: string[]): string {
  const words = path.at(-1) === "default" ? path.slice(0, -1) : path;
  return ["tide", ...words].join("-").replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
