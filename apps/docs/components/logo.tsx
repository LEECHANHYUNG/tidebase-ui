import { markPaths } from "@/lib/mark";

/**
 * With large text in the browser only the name grows, or the bar would be wider than a phone. Where
 * the name alone hardly fits in one line, the mark goes away.
 *
 * In high contrast mode an `<svg>` keeps a color of its own, whatever is behind it. There it takes
 * the color of the link instead.
 */
export function Logo() {
  return (
    <span className="inline-flex items-center gap-[8px]">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        fill="currentColor"
        className="size-[24px] shrink-0 max-[12.5rem]:hidden text-(--tide-color-text-brand) forced-colors:text-inherit"
      >
        {markPaths.map((path) => (
          <path key={path} d={path} />
        ))}
      </svg>
      tidebase-ui
    </span>
  );
}
