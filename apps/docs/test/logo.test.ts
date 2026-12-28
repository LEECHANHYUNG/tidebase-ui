import { type Browser, chromium, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, inject, test } from "vitest";
import { open, useBrowser } from "./open";

// The mark next to the name of the site, and the icons that are made from it.

const url = inject("url");

useBrowser();

const logoOf = (page: Page) =>
  page.getByRole("link", { name: "tidebase-ui", exact: true }).filter({ visible: true });

/** The color of the brand as red, green and blue. */
const readBrand = (page: Page) =>
  page.evaluate(() => {
    const context = document.createElement("canvas").getContext("2d")!;
    const style = getComputedStyle(document.documentElement);
    context.fillStyle = style.getPropertyValue("--tide-color-text-brand");
    context.fillRect(0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  });

const places = [
  { what: "the landing page", path: "/", width: 320 },
  { what: "the landing page", path: "/", width: 390 },
  { what: "the landing page", path: "/", width: 1440 },
  { what: "an article", path: "/button", width: 320 },
  { what: "an article", path: "/button", width: 390 },
  { what: "the menu of an article", path: "/button", width: 1440 },
];

describe.each(places)("$what at $width px", ({ path, width }) => {
  const viewport = { width, height: 800 };

  test("has the mark in front of the name, and the link is called by the name alone", async () => {
    const { page, problems, close } = await open(url + path, { viewport });
    const logo = logoOf(page);
    expect(await logo.count()).toBe(1);
    expect(await logo.ariaSnapshot()).toBe('- link "tidebase-ui":\n  - /url: /');
    const { mark, name, lines, styles } = await logo.evaluate((it) => {
      const text = document.createTreeWalker(it, NodeFilter.SHOW_TEXT).nextNode()!;
      const range = document.createRange();
      range.selectNodeContents(text);
      return {
        mark: it.querySelector("svg")!.getBoundingClientRect().toJSON() as DOMRect,
        name: range.getBoundingClientRect().toJSON() as DOMRect,
        lines: range.getClientRects().length,
        styles: it.querySelectorAll("[style]").length,
      };
    });
    expect([mark.width, mark.height]).toEqual([24, 24]);
    expect(name.left - mark.right).toBeCloseTo(8, 1);
    expect(lines).toBe(1);
    expect(styles).toBe(0);
    expect(problems).toEqual([]);
    await close();
  });

  test("covers no other button or link, and nothing is wider than the screen", async () => {
    const { page, close } = await open(url + path, { viewport });
    const { others, covered } = await logoOf(page).evaluate((logo) => {
      const own = logo.getBoundingClientRect();
      const others = [...document.querySelectorAll("a, button")]
        .filter(
          (it) =>
            it !== logo && it.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
        )
        .map((it) => ({ it, box: it.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0 && box.top < 56);
      return {
        others: others.length,
        covered: others
          .filter(
            ({ box }) =>
              box.left < own.right &&
              box.right > own.left &&
              box.top < own.bottom &&
              box.bottom > own.top,
          )
          .map(({ it }) => it.outerHTML.slice(0, 80)),
      };
    });
    expect(others).toBeGreaterThan(0);
    expect(covered).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await close();
  });

  test.each(["light", "dark"] as const)(
    "has the mark in the color of the link in high contrast mode, %s",
    async (colorScheme) => {
      const { page, close } = await open(url + path, {
        viewport,
        colorScheme,
        forcedColors: "active",
      });
      const { mark, link, background } = await logoOf(page).evaluate((it) => ({
        mark: getComputedStyle(it.querySelector("path")!).fill,
        link: getComputedStyle(it).color,
        background: getComputedStyle(document.body).backgroundColor,
      }));
      expect(mark).toBe(link);
      expect(mark).not.toBe(background);
      await close();
    },
  );
});

describe("with 32 px as the size of text in the browser", () => {
  let browser: Browser;
  beforeAll(async () => {
    browser = await chromium.launch({ args: ["--blink-settings=defaultFontSize=32"] });
  });
  afterAll(() => browser?.close());

  test.each([
    { path: "/", width: 320, hasMark: false },
    { path: "/", width: 399, hasMark: false },
    { path: "/", width: 400, hasMark: true },
    { path: "/button", width: 320, hasMark: false },
    { path: "/button", width: 399, hasMark: false },
    { path: "/button", width: 400, hasMark: true },
  ])("the bar of $path fits at $width px", async ({ path, width, hasMark }) => {
    const { page, close } = await open(url + path, { viewport: { width, height: 800 } }, browser);
    const logo = logoOf(page);
    expect(await logo.locator("svg").isVisible()).toBe(hasMark);
    // At 320px the name alone already took two lines.
    if (width > 320) expect((await logo.boundingBox())!.height).toBeLessThan(56);
    const { name, buttons } = await logo.evaluate((it) => ({
      name: it.getBoundingClientRect().right,
      buttons: [...it.closest("header")!.querySelectorAll("button")]
        .map((button) => button.getBoundingClientRect())
        .filter((box) => box.width > 0)
        .map(({ left, right }) => ({ left, right })),
    }));
    expect(buttons.length).toBeGreaterThan(0);
    for (const { left, right } of buttons) {
      expect(left).toBeGreaterThanOrEqual(name);
      expect(right).toBeLessThanOrEqual(width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await close();
  });
});

test("the mark has the color of the brand, in both themes", async () => {
  const seen = [];
  for (const colorScheme of ["light", "dark"] as const) {
    const { page, close } = await open(url, { colorScheme });
    const { mark, brand } = await logoOf(page).evaluate((it) => {
      const probe = document.body.appendChild(document.createElement("i"));
      probe.style.color = "var(--tide-color-text-brand)";
      const brand = getComputedStyle(probe).color;
      probe.remove();
      return { mark: getComputedStyle(it.querySelector("path")!).fill, brand };
    });
    expect(mark).toBe(brand);
    seen.push(mark);
    await close();
  }
  expect(new Set(seen).size).toBe(2);
});

/** The addresses in the head of a page, without what Next.js adds for the cache. */
const iconsOf = (page: Page) =>
  page.locator("head link[rel$=icon]").evaluateAll((all) =>
    all.map((it) => {
      const { rel, href, type, sizes } = it as HTMLLinkElement;
      return { rel, path: new URL(href).pathname, href, type, sizes: sizes.value };
    }),
  );

// One page of every root layout.
test.each(["/", "/button", "/checks/install", "/checks/csp", "/checks/examples"])(
  "%s links to the icons, and all of them arrive",
  async (path) => {
    const { page, close } = await open(url + path);
    const icons = await iconsOf(page);
    await close();
    expect(icons.map(({ rel, path, type, sizes }) => [rel, path, type, sizes])).toEqual([
      ["icon", "/favicon.ico", "image/x-icon", "48x48"],
      ["icon", "/icon.svg", "image/svg+xml", "any"],
      ["apple-touch-icon", "/apple-icon.png", "image/png", "180x180"],
    ]);
    // Browsers ask for /favicon.ico also without a link.
    for (const { href, path, type } of icons) {
      for (const address of [href, url + path]) {
        const response = await fetch(address);
        expect([address, response.status]).toEqual([address, 200]);
        expect(response.headers.get("content-type")).toBe(type);
      }
    }
  },
);

test("an .ico file has the sizes of tabs and of the taskbar", async () => {
  const file = Buffer.from(await (await fetch(`${url}/favicon.ico`)).arrayBuffer());
  const sizes = Array.from({ length: file.readUInt16LE(4) }, (_, it) => file[6 + 16 * it]);
  expect(sizes).toEqual([16, 32, 48]);
});

// Chromium without a window never loads the icon of a page. As pictures in the page they come
// under the same policy. The pictures in the repository are old when these colors differ:
// `pnpm --filter docs icons` makes them again.
test.each(["light", "dark"] as const)(
  "the strict policy lets the icons through, and they have the color of the brand, %s",
  async (colorScheme) => {
    const brands = { light: [0], dark: [0] };
    for (const theme of ["light", "dark"] as const) {
      const { page, close } = await open(url, { colorScheme: theme });
      brands[theme] = await readBrand(page);
      await close();
    }
    const { page, problems, close } = await open(`${url}/checks/csp`, { colorScheme });
    const look = (path: string) =>
      page.evaluate(async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 180;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0, 180, 180);
        const { data } = context.getImageData(0, 0, 180, 180);
        const at = (x: number, y: number) => [...data.slice((y * 180 + x) * 4).slice(0, 4)];
        return {
          corner: at(0, 0),
          // In the base and in the piece, in every icon.
          mark: [at(60, 120).slice(0, 3), at(130, 60).slice(0, 3)],
          isOpaque: data.every((value, index) => index % 4 !== 3 || value === 255),
        };
      }, path);
    const expectBrand = (mark: number[][], brand: number[]) => {
      for (const color of mark) {
        const apart = color.map((channel, index) => Math.abs(channel - brand[index]!));
        expect(Math.max(...apart), `${color} and ${brand}`).toBeLessThanOrEqual(1);
      }
    };

    const svg = await look("/icon.svg");
    expectBrand(svg.mark, brands[colorScheme]);
    expect(svg.corner[3]).toBe(0);
    for (const path of ["/favicon.ico", "/apple-icon.png"]) {
      const { mark, corner, isOpaque } = await look(path);
      expectBrand(mark, brands.light);
      expect(corner, path).toEqual([255, 255, 255, 255]);
      expect(isOpaque, path).toBe(true);
    }
    expect(problems).toEqual([]);
    await close();
  },
);

test("the icon for tabs is the mark of the bar", async () => {
  const { page, close } = await open(url);
  const shapes = await logoOf(page)
    .locator("path")
    .evaluateAll((all) => all.map((it) => it.getAttribute("d")));
  const svg = await (await fetch(`${url}/icon.svg`)).text();
  await close();
  expect([...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1])).toEqual(shapes);
  expect(shapes).toHaveLength(2);
});
