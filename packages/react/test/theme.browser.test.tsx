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
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { container, hydrate, render } from "./render.tsx";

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
      const surface = {
        background: "var(--tide-color-bg-raised)",
        color: "var(--tide-color-text-neutral)",
      };
      const items = <MenuItem onSelect={() => {}}>Rename</MenuItem>;
      render(
        <main data-theme={inner}>
          <Menu>
            <MenuTrigger>Edit</MenuTrigger>
            <MenuContent style={surface}>{items}</MenuContent>
          </Menu>
          <Menu>
            <MenuTrigger>Plain</MenuTrigger>
            <MenuContent>{items}</MenuContent>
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
      await expectAccessible(menu.element());

      // Without colors of its own, a menu has those the browser picks by `color-scheme`.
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
    // An earlier test may have left it where the button will be.
    await commands.releaseMouse();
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
});
