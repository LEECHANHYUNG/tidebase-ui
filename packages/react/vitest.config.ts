import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import type { BrowserCommand } from "vitest/node";

/** Renders the fixture in Node, where there is no document, like a real server. */
const renderOnServer: BrowserCommand<[]> = async ({ project }) => {
  const { render } = await project.import<typeof import("./test/server.tsx")>(
    `${import.meta.dirname}/test/server.tsx`,
  );
  return render();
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
          include: ["react", "react/jsx-dev-runtime", "react-dom", "react-dom/client"],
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
            commands: { renderOnServer },
          },
        },
      },
    ],
  },
});
