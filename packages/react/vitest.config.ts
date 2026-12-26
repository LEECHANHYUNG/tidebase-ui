import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";
import type { MediaSettings } from "./test/commands.ts";
import type { fixtures } from "./test/fixture.tsx";

/** Renders a fixture in Node, where there is no document, like a real server. */
const renderOnServer: BrowserCommand<[name: keyof typeof fixtures]> = async ({ project }, name) => {
  const { render } = await project.import<typeof import("./test/server.tsx")>(
    `${import.meta.dirname}/test/server.tsx`,
  );
  return render(name);
};

/** Turns on settings of the operating system, such as high contrast. */
const emulateMedia: BrowserCommand<[settings: MediaSettings]> = ({ page }, settings) =>
  page.emulateMedia(settings);

/** Moves the mouse onto the only match and, if asked, presses without letting go. */
const holdMouse: BrowserCommand<[selector: string, press: boolean]> = async (
  { page, iframe },
  selector,
  press,
) => {
  await iframe.locator(selector).hover();
  if (press) await page.mouse.down();
};

const releaseMouse: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.up();
  await page.mouse.move(0, 0);
};

/** Chromium, unless a script asks for "firefox" or "webkit". */
const browser = (process.env.TEST_BROWSER ?? "chromium") as "chromium" | "firefox" | "webkit";

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["test/**/*.test.ts"],
          exclude: ["test/**/*.browser.test.*"],
        },
      },
      {
        optimizeDeps: {
          include: [
            "axe-core",
            "lucide-react",
            "react",
            "react/jsx-runtime",
            "react/jsx-dev-runtime",
            "react-dom",
            "react-dom/client",
          ],
        },
        test: {
          name: "browser",
          include: ["test/**/*.browser.test.{ts,tsx}"],
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            provider: playwright(),
            instances: [{ browser, viewport: { width: 390, height: 664 } }],
            commands: { renderOnServer, emulateMedia, holdMouse, releaseMouse },
          },
        },
      },
    ],
  },
});
