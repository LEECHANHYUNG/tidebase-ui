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

/** Chrome keeps a cookie for 400 days at most. Safari cuts it to 7 days. */
const ATTRIBUTES = "; Path=/; Max-Age=34560000; SameSite=Lax";

/** What to write to `document.cookie`. */
export const themeCookie = (theme: Theme) => `${themeCookieName}=${theme}${ATTRIBUTES}`;

/**
 * Goes into an inline `<script>` in `<head>`, on every page. It sets the saved theme
 * before anything is drawn, and saves it again: Safari deletes a cookie that a script
 * wrote after 7 days, so without this the theme would be lost a week after it was chosen.
 */
export const themeScript = `(()=>{let t=/(?:^|; )${themeCookieName}=(light|dark|system)(?:;|$)/.exec(document.cookie)?.[1];if(t){document.documentElement.dataset.theme=t;document.cookie="${themeCookieName}="+t+"${ATTRIBUTES}"}})()`;

/**
 * Lets `themeScript` run under a strict Content-Security-Policy. Put it into `script-src`,
 * in single quotes. It changes whenever the script does, so do not copy the value.
 */
export const themeScriptHash = "sha256-YiXJOBvHpI9hrpCDflZv62PcXV33r2xMwIohB3OId9I=";
