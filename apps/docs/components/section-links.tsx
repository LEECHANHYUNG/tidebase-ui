"use client";

import { useEffect } from "react";

/**
 * Has the browser follow the links to a heading of this page. The router of Next.js does not move
 * when the address has that heading already, and never moves the start of the Tab order. A plain
 * `<a>` alone does both, but Next.js does not know its entry in the history: on the way back from
 * an article the address changes and the article stays.
 */
export function SectionLinks() {
  useEffect(() => {
    const follow = (event: MouseEvent) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest("a");
      if (!link?.hash || link.href !== new URL(link.hash, location.href).href) return;
      // The router leaves such a click alone. What else listens to it, such as the menu of a
      // phone that closes, still hears of it.
      event.preventDefault();
      const { state } = history;
      location.assign(link.href);
      history.replaceState(state, "");
    };
    window.addEventListener("click", follow, true);
    return () => window.removeEventListener("click", follow, true);
  }, []);
  return null;
}
