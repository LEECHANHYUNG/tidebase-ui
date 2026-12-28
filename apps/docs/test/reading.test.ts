import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";
import { expect, inject, test } from "vitest";
import { DESKTOP, open, PHONE, useBrowser } from "./open";

// What someone sees who comes here for the first time.

const url = inject("url");
const app = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(app, path), "utf8");
const articles = globSync("*.mdx", { cwd: join(app, "content/docs") }).map((name) => {
  const text = read(`content/docs/${name}`);
  const inHeader = (key: string) => new RegExp(`^${key}: (.+)$`, "m").exec(text)?.[1];
  return {
    path: `/${name.replace(/\.mdx$/, "").replace(/^index$/, "")}`,
    title: inHeader("title")!,
    /** The name in the code. An article does not need to have one. */
    component: inHeader("component"),
    tables: [...text.matchAll(/<PropTable component="(\w+)"/g)].map((match) => match[1]!),
    examples: [...text.matchAll(/<Example name="([^"]+)"/g)].map((match) => match[1]!),
  };
});
const withExamples = articles.filter(({ examples }) => examples.length > 0);
const named = articles.filter(({ component }) => component);

useBrowser();

/** The code next to each example: what shows at first, and what unfolds. */
const codeOf = (page: Page) =>
  page.locator("[data-example]").evaluateAll((examples) =>
    examples.map((example) => {
      const demo = example.parentElement!;
      return {
        name: example.getAttribute("data-example")!,
        shown: demo.querySelector(":scope > figure pre")?.textContent ?? "",
        whole: demo.querySelector("details pre")?.textContent,
      };
    }),
  );
const indent = (code: string, by: number) => code.replace(/^(?=.)/gm, " ".repeat(by));
/** Every way in which an example can return its tags. */
const putBack = (jsx: string) => [
  `\n  return ${jsx};\n}`,
  `\n  return (\n${indent(jsx, 4)}\n  );\n}`,
  `\n  return (\n    <>\n${indent(jsx, 6)}\n    </>\n  );\n}`,
];

test("the articles that this file reads have examples and names", () => {
  expect(withExamples.length).toBeGreaterThan(5);
  expect(named.length).toBeGreaterThan(5);
});

test.each(withExamples)(
  "$path: the code next to an example is in its file as it is",
  async (it) => {
    const { page, close } = await open(url + it.path);
    const found = await codeOf(page);
    expect(found.map(({ name }) => name)).toEqual(it.examples);
    for (const { name, shown, whole } of found) {
      const file = read(`examples/${name}.tsx`).trimEnd();
      // Without a part that unfolds, the file could not be cut, and all of it shows.
      if (whole === undefined) {
        expect(shown, name).toBe(file);
        continue;
      }
      expect(whole, name).toBe(file);
      const [jsx, imports, ...others] = shown.split(/\n\n(?=<)/).reverse();
      expect(others, name).toEqual([]);
      expect(jsx, name).toMatch(/^<\w/);
      // With a line missing at either end, or other indents, it does not fit back in.
      const component = file.slice(file.indexOf("export default function "));
      expect(
        putBack(jsx!).filter((it) => component.includes(it)),
        `${name}:\n${jsx}`,
      ).toHaveLength(1);
      if (imports) expect(`\n\n${file}`, name).toContain(`\n\n${imports}\n\n`);
    }
    await close();
  },
);

test("the first example of a component comes before any other code, and says what to import", async () => {
  for (const { path, component } of named) {
    const { page, close } = await open(url + path);
    const [first] = await codeOf(page);
    // Among the imports at the very top. A menu also needs a button, which comes from elsewhere.
    expect(first!.shown, path).toMatch(
      new RegExp(
        `^(?:import [^;]*;\\n)*import \\{[^}]*\\b${component}\\b[^}]*\\} from "@tidebase-ui/react`,
      ),
    );
    const isFirst = await page
      .locator("#nd-page")
      .evaluate((it) => it.querySelector("pre, [data-example]")!.matches("[data-example]"));
    expect(isFirst, path).toBe(true);
    await close();
  }
});

test("the whole file unfolds without JavaScript", async () => {
  const { page, close } = await open(`${url}/button`, { javaScriptEnabled: false });
  const demo = page.locator('[data-example="button/save"]').locator("..");
  const whole = demo.locator("details pre");
  expect(await whole.isVisible()).toBe(false);
  await demo.getByText("전체 코드").click();
  expect(await whole.isVisible()).toBe(true);
  await close();
});

test("nothing in an example is cut off on a phone", async () => {
  for (const { path } of withExamples) {
    const { page, close } = await open(url + path, { viewport: PHONE });
    const outside = await page.locator("[data-example]").evaluateAll((examples) =>
      examples
        .filter((example) => {
          const { left, right } = example.getBoundingClientRect();
          return [...example.children].some((it) => {
            const box = it.getBoundingClientRect();
            return box.width > 0 && (box.left < left || box.right > right);
          });
        })
        .map((example) => example.getAttribute("data-example")),
    );
    expect(outside).toEqual([]);
    await close();
  }
});

test("the name in the code is next to the title, in the article and in the side bar", async () => {
  const { page, close } = await open(`${url}/install`, { viewport: DESKTOP });
  const links = await page
    .locator("#nd-sidebar a[href^='/']")
    .evaluateAll((all) => all.map((it) => [it.getAttribute("href"), it.textContent]));
  await close();
  for (const { path, title, component } of articles) {
    expect(links).toContainEqual([path, `${title}${component ?? ""}`]);
  }
  for (const { path, title, component } of articles.filter((it) => it.path !== "/")) {
    const html = await (await fetch(url + path)).text();
    const heading = /<h1[^>]*>(.*?)<\/h1>/.exec(html)![1]!.replace(/<[^>]*>/g, "");
    expect(heading.replace(/\s+/g, " ").trim()).toBe(component ? `${title} ${component}` : title);
  }
});

test("the introduction shows every component, and says that there is no package yet", async () => {
  const { page, close } = await open(url, { viewport: DESKTOP });
  const intro = page.getByRole("main");
  expect(await intro.innerText()).toContain("아직 npm에 없어 설치할 수 없습니다.");
  const linked = await intro
    .locator("a")
    .evaluateAll((all) => all.map((it) => it.getAttribute("href")));
  const cards = await page.locator("[data-component-card]").evaluateAll((all) =>
    all.map((card) => ({
      // The preview is inert, and can have links too.
      path: card.querySelector("a:not([inert] *)")!.getAttribute("href"),
      name: card.querySelector("a:not([inert] *)")!.textContent,
      links: card.querySelectorAll("a:not([inert] *)").length,
      isInert: card.querySelector("[inert]")!.querySelectorAll("*").length > 0,
    })),
  );
  // Which components need an article is up to articles.test.ts.
  for (const { path, title, component, tables } of articles) {
    if (tables.length > 0) expect(linked, title).toContain(path);
    if (!component) continue;
    expect(cards).toContainEqual({ path, name: `${title}${component}`, links: 1, isInert: true });
  }
  await close();
});

test("the card of a component opens its article wherever it is pressed", async () => {
  const { page, close } = await open(url, { viewport: DESKTOP });
  const preview = page.locator("[data-component-card] [inert]").first();
  await preview.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await preview.boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.waitForURL(`${url}/button`);
  await close();
});

test("the screen in the introduction works", async () => {
  const { page, close } = await open(url);
  const form = page.getByRole("main").locator("form");
  // The button saves nothing until React is there.
  await form.locator("[type=submit]").waitFor();
  await form.getByRole("button", { name: "저장" }).click();
  expect(await form.innerText()).toContain("가게 이름을 적어 주세요.");
  await form.getByLabel("가게").fill("모퉁이 식당");
  await form.getByRole("button", { name: "저장" }).click();
  await expect
    .poll(() => form.getByRole("status").textContent())
    .toBe("모퉁이 식당에서 쓴 18,500원을 저장했습니다. 이번 달 쓴 돈은 1,087,800원입니다.");
  await close();
});

test("the screen in the introduction never says that it saved something next to an error", async () => {
  const { page, close } = await open(url);
  const form = page.getByRole("main").locator("form");
  // The button saves nothing until React is there.
  await form.locator("[type=submit]").waitFor();
  const status = form.getByRole("status");
  const save = () => form.getByRole("button", { name: "저장" }).click();
  for (const { label, good, bad, error } of [
    { label: "가게", good: "서점", bad: "", error: "가게 이름을 적어 주세요." },
    { label: "가게", good: "서점", bad: "   ", error: "가게 이름을 적어 주세요." },
    { label: "금액", good: "7000", bad: "", error: "금액을 적어 주세요." },
  ]) {
    const what = `${label}: "${bad}"`;
    const field = form.getByLabel(label);
    await form.getByLabel("가게").fill("서점");
    await field.fill(good);
    await save();
    await expect.poll(() => status.textContent(), { message: what }).toContain("저장했습니다.");
    expect(await form.innerText(), what).not.toContain(error);
    // What it said was about the old value.
    await field.fill(bad);
    await expect.poll(() => status.textContent(), { message: what }).toBe("");
    await save();
    await expect.poll(() => form.innerText(), { message: what }).toContain(error);
    expect(await status.textContent(), what).toBe("");
    await field.fill(good);
  }
  // A blank never gets into an amount, so the one that was saved is still there.
  await save();
  await form.getByLabel("금액").fill("   ");
  expect(await form.getByLabel("금액").inputValue()).toBe("7,000");
  // After 18,500원 twice and 7,000원 twice.
  expect(await status.textContent()).toBe(
    "서점에서 쓴 7,000원을 저장했습니다. 이번 달 쓴 돈은 1,120,300원입니다.",
  );
  await close();
});

/** What the list of tokens shows, and what the site itself gets when it uses them. */
async function lookAtTokens(colorScheme: "light" | "dark", names: string[]) {
  const { page, close } = await open(`${url}/tokens`, { viewport: DESKTOP, colorScheme });
  const rows = await page.locator("[data-token]").evaluateAll((all) =>
    all.map((row) => {
      const headings = [...row.closest("ul")!.parentElement!.querySelectorAll(":scope > p > span")];
      const samples = ["밝게", "어둡게"].map((label) => {
        const heading = headings.find((it) => it.textContent === label);
        const sample = [...row.querySelectorAll("[data-theme]")].find(
          (it) => it.getBoundingClientRect().left === heading?.getBoundingClientRect().left,
        )?.firstElementChild;
        if (!sample) return null;
        const { backgroundColor, boxShadow } = getComputedStyle(sample);
        return { color: backgroundColor, shadow: boxShadow };
      });
      return { path: row.getAttribute("data-token")!, text: row.textContent!, samples };
    }),
  );
  const real = await page.evaluate(
    (all) =>
      Object.fromEntries(
        all.map((name) => {
          const probe = document.body.appendChild(document.createElement("div"));
          probe.style.cssText = `position: absolute; width: var(${name}); background-color: var(${name}); box-shadow: var(${name})`;
          const { backgroundColor, boxShadow, width } = getComputedStyle(probe);
          const found = { color: backgroundColor, shadow: boxShadow, width };
          probe.remove();
          return [name, found];
        }),
      ),
    names,
  );
  await close();
  return { rows, real };
}

test("a token shows its value, and a color shows both themes but never its value", async () => {
  const css = read("node_modules/@tidebase-ui/tokens/dist/tokens.css");
  const names = read("../../packages/tokens/test/names.txt").trim().split("\n");
  const inLight = await lookAtTokens("light", names);
  const inDark = await lookAtTokens("dark", names);
  // Both samples stay as they are, whatever the theme of the site is.
  expect(inDark.rows).toEqual(inLight.rows);
  expect(inLight.rows).toHaveLength(names.length);
  for (const { path, text, samples } of inLight.rows) {
    const name = names.find(
      (it) =>
        text.includes(it) &&
        !names.some((other) => other.length > it.length && text.includes(other)),
    )!;
    expect(name, path).toBeDefined();
    const real = [inLight.real[name]!, inDark.real[name]!];
    if (path.startsWith("vars.color.")) {
      const colors = samples.map((it) => it?.color);
      expect(colors[0], path).toMatch(/\d/);
      expect(colors[0], path).not.toBe("rgba(0, 0, 0, 0)");
      expect(colors[1], path).not.toBe(colors[0]);
      expect(colors, path).toEqual(real.map((it) => it.color));
    } else if (path.startsWith("vars.shadow.")) {
      const shadows = samples.map((it) => it?.shadow);
      expect(shadows, path).not.toContain("none");
      expect(shadows, path).toEqual(real.map((it) => it.shadow));
    } else {
      const value = new RegExp(`${name}: ?([^;}]+)`).exec(css)![1]!.trim();
      const inPixels = value.endsWith("rem") ? ` (${real[0]!.width})` : "";
      expect(text, path).toBe(`${path}${name}${value}${inPixels}`);
    }
  }
  const { page, close } = await open(`${url}/tokens`, { viewport: DESKTOP });
  expect(await page.locator("#nd-page").innerText()).not.toMatch(/oklch\(|rgb\(|#[0-9a-f]{6}\b/i);
  await close();
});

test("the search finds a component by its name, and shows no tag of this site", async () => {
  const search = async (query: string) => {
    const response = await fetch(`${url}/api/search?query=${encodeURIComponent(query)}`);
    return (await response.json()) as { url: string; content: string }[];
  };
  for (const { path, component } of named) {
    const [first] = await search(component!);
    expect(first?.url, component).toBe(path);
  }
  for (const query of ["Button", "example", "PropTable", "TokenTable", "component", "group"]) {
    const found = (await search(query)).map(({ content }) => content.replace(/<\/?mark>/g, ""));
    expect(
      found.filter((it) => /(example|proptable|tokentable) *\w*:? *\w+[:=]/i.test(it)),
    ).toEqual([]);
  }
});

/** The buttons for the theme are in the side bar of an article, and in the bar of the landing page. */
const themeButtons = [
  { path: "/install", bar: "#nd-sidebar" },
  { path: "/", bar: "#nd-nav" },
];

test.each(themeButtons)(
  "the buttons for the theme are small, and large enough to press: $path",
  async ({ path, bar }) => {
    const { page, close } = await open(url + path, { viewport: DESKTOP });
    const buttons = page.locator(`${bar} button[aria-pressed]`);
    expect(await buttons.evaluateAll((all) => all.map((it) => it.ariaLabel))).toEqual([
      "밝게",
      "어둡게",
      "기기 설정",
    ]);
    for (const button of await buttons.all()) {
      const { width, height } = (await button.boundingBox())!;
      expect(Math.min(width, height)).toBeGreaterThanOrEqual(24);
      expect(Math.max(width, height)).toBeLessThan(40);
    }
    await close();
  },
);

/**
 * How many pixels of `picked` stand out by 3:1 or more, both from the color around them and from
 * what is there while the button is not picked. And how many differ at all.
 */
const comparePictures = (page: Page, picked: string, other: string) =>
  page.evaluate(
    async (pictures) => {
      const [one, two] = await Promise.all(
        pictures.map(async (picture) => {
          const image = new Image();
          image.src = `data:image/png;base64,${picture}`;
          await image.decode();
          const canvas = new OffscreenCanvas(image.width, image.height);
          const context = canvas.getContext("2d")!;
          context.drawImage(image, 0, 0);
          const { data } = context.getImageData(0, 0, image.width, image.height);
          return Array.from({ length: data.length / 4 }, (_, index) =>
            [...data.slice(index * 4, index * 4 + 3)].join(),
          );
        }),
      );
      const light = (color: string) => {
        const [red, green, blue] = color.split(",").map((it) => {
          const part = Number(it) / 255;
          return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
      };
      const contrast = (a: string, b: string) => {
        const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y);
        return (bright! + 0.05) / (dark! + 0.05);
      };
      const counts = new Map<string, number>();
      for (const it of one!) counts.set(it, (counts.get(it) ?? 0) + 1);
      const around = [...counts].sort(([, a], [, b]) => b - a)[0]![0];
      return {
        marked: one!.filter((it, at) => contrast(it, around) >= 3 && contrast(it, two![at]!) >= 3)
          .length,
        changed: one!.filter((it, at) => it !== two![at]).length,
      };
    },
    [picked, other],
  );

const looks = [
  { colorScheme: "light", forcedColors: "none" },
  { colorScheme: "dark", forcedColors: "none" },
  { colorScheme: "light", forcedColors: "active" },
  { colorScheme: "dark", forcedColors: "active" },
] as const;

test.each(themeButtons.flatMap((place) => looks.map((look) => ({ ...place, ...look }))))(
  "the theme that is picked has a mark, not only another color: $path, $colorScheme, forced colors $forcedColors",
  async ({ path, bar, ...options }) => {
    const { page, close } = await open(url + path, { viewport: DESKTOP, ...options });
    const buttons = page.locator(`${bar} button[aria-pressed]`);
    const pick = async (label: string) => {
      await buttons.and(page.getByLabel(label, { exact: true })).click();
      await page.mouse.move(0, 0);
      const looks = [];
      for (const button of await buttons.all()) {
        looks.push({
          isPicked: (await button.getAttribute("aria-pressed")) === "true",
          places: [await button.boundingBox(), await button.locator("svg").boundingBox()],
          picture: (await button.screenshot()).toString("base64"),
        });
      }
      return looks;
    };
    // The site looks the same with both, so what differs is the buttons alone.
    const byHand = await pick(options.colorScheme === "light" ? "밝게" : "어둡게");
    const byDevice = await pick("기기 설정");
    expect(byHand.filter(({ isPicked }) => isPicked)).toHaveLength(1);
    expect(byDevice.map(({ isPicked }) => isPicked)).toEqual([false, false, true]);
    expect(byDevice.map(({ places }) => places)).toEqual(byHand.map(({ places }) => places));

    for (const [index, one] of byHand.entries()) {
      const two = byDevice[index]!;
      const there = await comparePictures(page, one.picture, two.picture);
      const back = await comparePictures(page, two.picture, one.picture);
      // Fewer pixels than this are easy to miss.
      if (one.isPicked) expect(there.marked).toBeGreaterThanOrEqual(20);
      else expect(there.marked).toBe(0);
      if (two.isPicked) expect(back.marked).toBeGreaterThanOrEqual(20);
      else expect(back.marked).toBe(0);
      if (!one.isPicked && !two.isPicked) expect(there.changed).toBe(0);
    }
    // The ring for focus is on top of the button next to it.
    await buttons.nth(2).focus();
    await page.keyboard.press("Shift+Tab");
    const { x, y, width, height } = (await buttons.nth(1).boundingBox())!;
    const side = { y: y + height / 2 - 4, width: 2, height: 8 };
    const [before, after] = [
      await page.screenshot({ clip: { ...side, x: x - 2 } }),
      await page.screenshot({ clip: { ...side, x: x + width } }),
    ];
    expect(after.equals(before)).toBe(true);
    await close();
  },
);

test.each([PHONE, DESKTOP])(
  "a missing article is said in the middle of the screen",
  async (viewport) => {
    const { page, close } = await open(`${url}/slider`, { viewport });
    // The menu is still there, to go on from.
    if (viewport === DESKTOP) expect(await page.locator("#nd-sidebar").isVisible()).toBe(true);
    const { y } = (await page.getByRole("heading", { name: "404" }).boundingBox())!;
    expect(y).toBeGreaterThan(viewport.height / 5);
    expect(y).toBeLessThan(viewport.height / 2);
    await close();
  },
);
