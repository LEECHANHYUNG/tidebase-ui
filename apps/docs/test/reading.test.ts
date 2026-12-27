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
const lines = (code: string) => code.split("\n").map((line) => line.trim());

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
      const parts = shown.split(/\n\n(?=<)/);
      const jsx = parts.pop()!;
      expect(jsx, name).toMatch(/^</);
      expect(lines(file).join("\n"), name).toContain(lines(jsx).join("\n"));
      for (const line of parts.flatMap(lines)) expect(lines(file), name).toContain(line);
    }
    await close();
  },
);

test("the first example of a component comes before any other code, and says what to import", async () => {
  for (const { path, component } of named) {
    const { page, close } = await open(url + path);
    const [first] = await codeOf(page);
    expect(first!.shown, path).toMatch(
      new RegExp(`^import \\{[^}]*\\b${component}\\b[^}]*\\} from "@tidebase-ui/react`),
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
  const { page, close } = await open(url, { viewport: DESKTOP });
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
  const intro = page.locator("#nd-page");
  expect(await intro.innerText()).toContain("아직 npm에 올리지 않았다");
  const linked = await intro
    .locator("a")
    .evaluateAll((all) => all.map((it) => it.getAttribute("href")));
  const cards = await page.locator("[data-component-card]").evaluateAll((all) =>
    all.map((card) => ({
      path: card.querySelector("a")!.getAttribute("href"),
      name: card.querySelector("a")!.textContent,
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
  const { x, y, width, height } = (await preview.boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.waitForURL(`${url}/button`);
  await close();
});

test("the screen in the introduction works", async () => {
  const { page, close } = await open(url);
  const form = page.locator("#nd-page form");
  await form.getByRole("button", { name: "저장" }).click();
  expect(await form.innerText()).toContain("가게 이름을 적어 주세요.");
  await form.getByLabel("가게").fill("모퉁이 식당");
  await form.getByRole("button", { name: "저장" }).click();
  await expect
    .poll(() => form.getByRole("status").textContent())
    .toBe("모퉁이 식당에서 쓴 18,500원을 저장했어요.");
  await close();
});

test("a token shows its value, and a color shows both themes but never its value", async () => {
  const css = read("node_modules/@tidebase-ui/tokens/dist/tokens.css");
  const { page, close } = await open(`${url}/tokens`, { viewport: DESKTOP });
  const rows = await page.locator("[data-token]").evaluateAll((all) =>
    all.map((row) => ({
      path: row.getAttribute("data-token")!,
      text: row.textContent!,
      colors: ["light", "dark"].map((theme) => {
        const sample = row.querySelector(`[data-theme=${theme}] > *`);
        return sample && getComputedStyle(sample).backgroundColor;
      }),
    })),
  );
  const names = read("../../packages/tokens/test/names.txt").trim().split("\n");
  expect(rows).toHaveLength(names.length);
  for (const { path, text, colors } of rows) {
    const name = names.find(
      (it) =>
        text.includes(it) &&
        !names.some((other) => other.length > it.length && text.includes(other)),
    )!;
    expect(name, path).toBeDefined();
    if (path.startsWith("vars.color.")) {
      expect(colors[0], path).toMatch(/\d/);
      expect(colors[0], path).not.toBe("rgba(0, 0, 0, 0)");
      expect(colors[1], path).not.toBe(colors[0]);
    } else if (!path.startsWith("vars.shadow.")) {
      const value = new RegExp(`${name}: ?([^;}]+)`).exec(css)![1]!.trim();
      expect(text, path).toContain(value);
    }
  }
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

test("the buttons for the theme are small, and large enough to press", async () => {
  const { page, close } = await open(url, { viewport: DESKTOP });
  const buttons = page.locator("#nd-sidebar button[aria-pressed]");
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
});

test.each([PHONE, DESKTOP])(
  "a missing article is said in the middle of the screen",
  async (viewport) => {
    const { page, close } = await open(`${url}/slider`, { viewport });
    const { y } = (await page.getByRole("heading", { name: "404" }).boundingBox())!;
    expect(y).toBeGreaterThan(viewport.height / 5);
    expect(y).toBeLessThan(viewport.height / 2);
    await close();
  },
);
