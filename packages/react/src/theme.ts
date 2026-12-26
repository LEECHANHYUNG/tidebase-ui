/** What a product saves: a theme, or `system` to follow the setting of the device. */
export type Theme = "light" | "dark" | "system";

/** The cookie that holds the theme. Read it on the server and pass it to `toTheme`. */
export const themeCookieName = "tide-theme";

/**
 * Turns the value of the cookie into a theme. Anything else a visitor may have in there,
 * and no cookie at all, become `system`.
 */
export function toTheme(value: string | undefined): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

/** Chrome keeps a cookie for 400 days at most. */
const ATTRIBUTES = "; Path=/; Max-Age=34560000; SameSite=Lax";

/** What to write to `document.cookie`. */
export const themeCookie = (theme: Theme) => `${themeCookieName}=${theme}${ATTRIBUTES}`;

/**
 * Goes into an inline `<script>` in `<head>`, on every page. It sets the saved theme
 * before anything is drawn, and saves it again: browsers delete a cookie some time after
 * it was written, Safari as soon as after 7 days, even if someone comes back every day.
 *
 * Then it stays, because the saved theme gets lost on a page that was made ahead of time
 * - when the browser brings the page back from memory: no script runs again, and the
 *   theme may have changed on another page meanwhile. Nothing fades then, for the same
 *   reason as in `setTheme`;
 * - when React starts over after a hydration error. It takes every attribute off `<html>`
 *   and writes those in the code, all at once. Only that looks like a theme that was gone
 *   and came back, so whoever sets the attribute without saving it is left alone.
 */
export const themeScript = [
  "(()=>{let p=document.documentElement,f=()=>{",
  `let t=/(?:^|; )${themeCookieName}=(light|dark|system)(?:;|$)/.exec(document.cookie)?.[1];`,
  `if(t){p.dataset.theme=t;document.cookie="${themeCookieName}="+t+"${ATTRIBUTES}"}};f();`,
  'addEventListener("pageshow",e=>{if(e.persisted){f();',
  "document.getAnimations().forEach(e=>e instanceof CSSTransition&&e.finish())}});",
  "new MutationObserver(r=>r[1]&&r.some(e=>e.oldValue===null)&&f())",
  '.observe(p,{attributeFilter:["data-theme"],attributeOldValue:true})})()',
].join("");

/**
 * Lets `themeScript` run under a strict Content-Security-Policy. Put it into `script-src`,
 * in single quotes. It changes whenever the script does, so do not copy the value.
 */
export const themeScriptHash = "sha256-vdbFJLirbWM38PJLlmnwvAC0v7mV9HbtnRs+TCGnhCA=";
