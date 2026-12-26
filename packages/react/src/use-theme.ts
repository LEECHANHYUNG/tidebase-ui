"use client";

import { useSyncExternalStore } from "react";
import { type Theme, themeCookie } from "./theme.ts";
import { still } from "./use-theme.css.ts";

/** Changes the theme of the whole page and saves it for the next visit. */
export function setTheme(theme: Theme): void {
  const page = document.documentElement;
  page.classList.add(still);
  page.dataset.theme = theme;
  // Makes the browser take over the new colors now, while nothing can fade.
  page.getBoundingClientRect();
  page.classList.remove(still);
  // biome-ignore lint/suspicious/noDocumentCookie: Safari 17.5 has no Cookie Store API.
  document.cookie = themeCookie(theme);
}

/**
 * The theme of the whole page, `system` included. It follows every change.
 * @param onServer What the server read from the cookie. With it, the first render is
 * right already. Without it, that is `system` until the page has hydrated.
 */
export function useTheme(onServer: Theme = "system"): Theme {
  return useSyncExternalStore(subscribe, read, () => onServer);
}

/** A page without the attribute, or with a wrong one, is light. */
function read(): Theme {
  const { theme } = document.documentElement.dataset;
  return theme === "dark" || theme === "system" ? theme : "light";
}

function subscribe(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
