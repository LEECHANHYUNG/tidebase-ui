import {
  Button,
  setTheme,
  type Theme,
  themeCookieName,
  themeScript,
  toTheme,
  useTheme,
} from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { commands, page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { container, hydrate, render, watchProblems } from "./render.tsx";

/** The background of a page and of what floats, from docs/design. */
const PAGE = { light: "oklch(0.94 0.014 340)", dark: "oklch(0.17 0.018 330)" };
const RAISED = { light: "oklch(0.995 0.003 340)", dark: "oklch(0.3 0.026 330)" };

const themes = ["light", "dark", "system"] as const;
const systems = ["light", "dark"] as const;
const html = document.documentElement;
const forget = () => {
  // biome-ignore lint/suspicious/noDocumentCookie: Safari 17.5 has no other way.
  document.cookie = `${themeCookieName}=; Path=/; Max-Age=0`;
};
const saved = () =>
  document.cookie
    .split("; ")
    .find((it) => it.startsWith(`${themeCookieName}=`))
    ?.split("=")[1];

/** Every themed value that an element gets, by name. */
function valuesOf(element: Element): Record<string, string> {
  const style = getComputedStyle(element);
  const names = new Set<string>();
  for (const { cssRules } of document.styleSheets) collect(cssRules);
  function collect(rules: CSSRuleList) {
    for (const rule of rules) {
      if ("cssRules" in rule) collect(rule.cssRules as CSSRuleList);
      if (!(rule instanceof CSSStyleRule)) continue;
      for (const name of rule.style) if (/^--tide-(color|shadow)-/.test(name)) names.add(name);
    }
  }
  return Object.fromEntries([...names].map((name) => [name, style.getPropertyValue(name)]));
}

beforeEach(forget);
afterEach(async () => {
  forget();
  delete html.dataset.theme;
  await commands.emulateMedia({ colorScheme: "light" });
});

describe.each(systems)("on a device that is %s", (system) => {
  const resolve = (theme: Theme) => (theme === "system" ? system : theme);
  beforeEach(() => commands.emulateMedia({ colorScheme: system }));

  test.each(themes)("`%s` works on the page and inside of every other theme", async (outer) => {
    html.dataset.theme = outer;
    render(
      <>
        <i data-theme="light" id="light" />
        <i data-theme="dark" id="dark" />
        {themes.map((middle) => (
          <div key={middle} data-theme={middle}>
            {themes.map((inner) => (
              <b key={inner} data-theme={inner} data-expected={resolve(inner)} />
            ))}
          </div>
        ))}
      </>,
    );
    await expect.poll(() => container.querySelectorAll("b").length).toBe(9);
    const expected = {
      light: valuesOf(container.querySelector("#light")!),
      dark: valuesOf(container.querySelector("#dark")!),
    };
    expect(expected.light["--tide-color-bg-page"]).toBe(PAGE.light);
    expect(expected.dark["--tide-color-bg-page"]).toBe(PAGE.dark);

    expect(valuesOf(html)).toEqual(expected[resolve(outer)]);
    expect(getComputedStyle(html).colorScheme).toBe(resolve(outer));
    for (const element of container.querySelectorAll<HTMLElement>("[data-theme]")) {
      const theme = resolve(element.dataset.theme as Theme);
      expect(valuesOf(element)).toEqual(expected[theme]);
      expect(getComputedStyle(element).colorScheme).toBe(theme);
    }
  });

  test.each([
    ["light", "dark"],
    ["dark", "light"],
    ["light", "system"],
    ["dark", "system"],
  ] as const)(
    "on a %s page, a menu opened in a part that is %s looks like it",
    async (outer, inner) => {
      html.dataset.theme = outer;
      const surface = { background: "Canvas", color: "CanvasText" };
      const items = <MenuItem onSelect={() => {}}>Rename</MenuItem>;
      render(
        <main data-theme={inner}>
          <Menu>
            <MenuTrigger>Edit</MenuTrigger>
            <MenuContent>{items}</MenuContent>
          </Menu>
          <Menu>
            <MenuTrigger>Plain</MenuTrigger>
            <MenuContent style={surface}>{items}</MenuContent>
          </Menu>
        </main>,
      );
      const theme = resolve(inner);
      await page.getByRole("button", { name: "Edit" }).click();
      const menu = page.getByRole("menu", { name: "Edit" });
      await expect.element(menu).toBeVisible();
      // It is above the page now, but takes its colors from where it is written.
      expect(menu.element().matches(":popover-open")).toBe(true);
      expect(getComputedStyle(menu.element()).backgroundColor).toBe(RAISED[theme]);
      // While it fades in, its text is paler than it is in the end.
      const movements = menu.element().getAnimations();
      await Promise.all(movements.map((it) => it.finished));
      await expectAccessible(menu.element());

      // The colors that the browser picks by `color-scheme` are those of the part as well.
      await page.getByRole("button", { name: "Plain" }).click();
      const plain = page.getByRole("menu", { name: "Plain" });
      await expect.element(plain).toBeVisible();
      const canvas = container.appendChild(document.createElement("i"));
      canvas.style.cssText = `color-scheme: ${theme}; background: Canvas; color: CanvasText`;
      const { backgroundColor, color } = getComputedStyle(plain.element());
      expect({ backgroundColor, color }).toEqual({
        backgroundColor: getComputedStyle(canvas).backgroundColor,
        color: getComputedStyle(canvas).color,
      });
    },
  );
});

test("`system` follows the device while the page is open", async () => {
  const background = () => valuesOf(html)["--tide-color-bg-page"];
  html.dataset.theme = "system";
  for (const system of ["dark", "light", "dark"] as const) {
    await commands.emulateMedia({ colorScheme: system });
    await expect.poll(background).toBe(PAGE[system]);
  }
});

test("a page that does not name a theme is light, on a dark device too", async () => {
  await commands.emulateMedia({ colorScheme: "dark" });
  expect(matchMedia("(prefers-color-scheme: dark)").matches).toBe(true);
  expect(valuesOf(html)["--tide-color-bg-page"]).toBe(PAGE.light);
  expect(getComputedStyle(html).colorScheme).toBe("light");
});

describe("changing the theme", () => {
  function Current({ onServer }: { onServer?: Theme }) {
    const theme = useTheme(onServer);
    seen.push(theme);
    return <output>{theme}</output>;
  }
  let seen: Theme[] = [];
  const output = page.getByRole("status");
  beforeEach(() => {
    seen = [];
  });

  test("it is applied, saved, and told to every reader", async () => {
    render(
      <>
        <Current />
        <Current />
      </>,
    );
    await expect.element(output.first()).toHaveTextContent("light");
    for (const theme of ["dark", "system", "light"] as const) {
      setTheme(theme);
      expect(html.dataset.theme).toBe(theme);
      expect(toTheme(saved())).toBe(theme);
      expect(saved()).toBe(theme);
      await expect.element(output.first()).toHaveTextContent(theme);
      await expect.element(output.last()).toHaveTextContent(theme);
    }
  });

  test("readers also follow a change that something else made", async () => {
    render(<Current />);
    await expect.element(output).toHaveTextContent("light");
    html.dataset.theme = "dark";
    await expect.element(output).toHaveTextContent("dark");
    html.dataset.theme = "purple";
    await expect.element(output).toHaveTextContent("light");
  });

  test("background and text change at the same moment, and a press still fades", async () => {
    html.dataset.theme = "light";
    render(<Button>Save</Button>);
    const button = page.getByRole("button", { name: "Save" });
    await expect.element(button).toBeVisible();
    const look = () => {
      const { backgroundColor, color } = getComputedStyle(button.element());
      return { backgroundColor, color };
    };
    setTheme("dark");
    expect(look()).toEqual({
      backgroundColor: "oklch(0.82 0.11 338)",
      color: "oklch(0.22 0.05 335)",
    });
    expect(document.getAnimations()).toEqual([]);
    expect(getComputedStyle(button.element()).transitionDuration).toBe("0.1s");
  });

  test("with what the server read, the first render is right already", async () => {
    html.dataset.theme = "dark";
    const problems = hydrate("<output>dark</output>", <Current onServer="dark" />);
    await expect.poll(() => seen.length).toBeGreaterThan(0);
    await expect.element(output).toHaveTextContent("dark");
    expect(new Set(seen)).toEqual(new Set(["dark"]));
    expect(problems).toEqual([]);
  });

  test("a page made ahead of time hydrates as `system`, and then shows the real one", async () => {
    html.dataset.theme = "dark";
    const problems = hydrate("<output>system</output>", <Current />);
    await expect.element(output).toHaveTextContent("dark");
    expect(seen[0]).toBe("system");
    expect(problems).toEqual([]);
  });
});

describe("the script for <head>", () => {
  const run = () => {
    const script = document.createElement("script");
    script.textContent = themeScript;
    document.head.append(script);
    script.remove();
  };
  const save = (value: string) => {
    // biome-ignore lint/suspicious/noDocumentCookie: Safari 17.5 has no other way.
    document.cookie = `${themeCookieName}=${value}; Path=/`;
  };

  test.each(themes)("sets a saved `%s`, also between other cookies", (theme) => {
    // biome-ignore lint/suspicious/noDocumentCookie: Safari 17.5 has no other way.
    document.cookie = `x-${themeCookieName}=other; Path=/; Max-Age=5`;
    save(theme);
    html.dataset.theme = theme === "light" ? "dark" : "light";
    run();
    expect(html.dataset.theme).toBe(theme);
    expect(saved()).toBe(theme);
  });

  test.each(["", "purple", "darker", "Dark", "%22%3E"])(
    "leaves the page alone when the cookie holds %j",
    (value) => {
      save(value);
      html.dataset.theme = "system";
      run();
      expect(html.dataset.theme).toBe("system");
    },
  );

  test("leaves the page alone without a cookie", () => {
    html.dataset.theme = "system";
    run();
    expect(html.dataset.theme).toBe("system");
    expect(saved()).toBeUndefined();
  });

  describe("when React starts over and draws <html> from the code again", () => {
    const Page = ({ by }: { by: string }) => (
      <html lang="en" data-theme="system" suppressHydrationWarning>
        <head>
          <title>Page</title>
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: This is how a product adds it. */}
          <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        </head>
        <body>{by}</body>
      </html>
    );
    let frame: HTMLIFrameElement;
    let root: Root | undefined;
    afterEach(() => {
      root?.unmount();
      frame.remove();
    });

    /** A page where the browser draws other text than the server did, in a frame of its own. */
    async function openBrokenPage() {
      frame = document.createElement("iframe");
      frame.srcdoc = `<!doctype html>${renderToString(<Page by="server" />)}`;
      const loaded = new Promise((done) => frame.addEventListener("load", done));
      document.body.append(frame);
      await loaded;
      const page = frame.contentDocument!;
      const before = page.documentElement.dataset.theme;
      const drawn = new Set<string | undefined>();
      const look = () => {
        drawn.add(page.documentElement.dataset.theme);
        frame.contentWindow?.requestAnimationFrame(look);
      };
      frame.contentWindow!.requestAnimationFrame(look);

      watchProblems();
      const errors: unknown[] = [];
      root = hydrateRoot(page, <Page by="browser" />, {
        onRecoverableError: (error) => errors.push(error),
      });
      await expect.poll(() => page.body.textContent).toBe("browser");
      await new Promise((done) => setTimeout(done, 100));
      expect(errors).toHaveLength(1);
      return { before, drawn: [...drawn], after: page.documentElement.dataset.theme };
    }

    test.each(themes)("a saved `%s` stays in every frame", async (theme) => {
      save(theme);
      expect(await openBrokenPage()).toEqual({ before: theme, drawn: [theme], after: theme });
      expect(saved()).toBe(theme);
    });

    test("without a cookie, the page is what the code says", async () => {
      expect(await openBrokenPage()).toEqual({
        before: "system",
        drawn: ["system"],
        after: "system",
      });
      expect(saved()).toBeUndefined();
    });
  });

  test("a page that comes back from memory gets the theme that was saved meanwhile", () => {
    const show = (persisted: boolean) =>
      dispatchEvent(new PageTransitionEvent("pageshow", { persisted }));
    save("light");
    html.dataset.theme = "system";
    run();
    save("dark");
    show(false);
    expect(html.dataset.theme).toBe("light");
    show(true);
    expect(html.dataset.theme).toBe("dark");
  });

  test("on a page that comes back, background and text change at the same moment", async () => {
    save("light");
    html.dataset.theme = "system";
    run();
    render(<Button>Save</Button>);
    const button = page.getByRole("button", { name: "Save" });
    await expect.element(button).toBeVisible();
    save("dark");
    dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    const { backgroundColor, color } = getComputedStyle(button.element());
    expect({ backgroundColor, color }).toEqual({
      backgroundColor: "oklch(0.82 0.11 338)",
      color: "oklch(0.22 0.05 335)",
    });
  });

  describe("does not undo what someone else set", () => {
    /** Long enough for whatever watches the page to act. */
    const settle = () => new Promise((done) => setTimeout(done));
    beforeEach(() => {
      html.dataset.theme = "system";
      save("dark");
      run();
      expect(html.dataset.theme).toBe("dark");
    });

    test("a theme that is not saved, such as a preview", async () => {
      html.dataset.theme = "light";
      await settle();
      expect(html.dataset.theme).toBe("light");
      delete html.dataset.theme;
      await settle();
      expect(html.dataset.theme).toBeUndefined();
      html.dataset.theme = "light";
      await settle();
      expect(html.dataset.theme).toBe("light");
      expect(saved()).toBe("dark");
    });

    test("a theme from setTheme() when the browser refuses to save it", async () => {
      vi.spyOn(document, "cookie", "set").mockImplementation(() => {});
      setTheme("light");
      await settle();
      expect(html.dataset.theme).toBe("light");
      expect(saved()).toBe("dark");
    });

    test("a part of the page", async () => {
      const part = container.appendChild(document.createElement("div"));
      part.dataset.theme = "light";
      part.removeAttribute("data-theme");
      part.dataset.theme = "system";
      await settle();
      expect(part.dataset.theme).toBe("system");
      expect(html.dataset.theme).toBe("dark");
    });
  });
});
