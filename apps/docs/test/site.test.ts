import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { themeCookieName } from "@tidebase-ui/react";
import type { AxeResults } from "axe-core";
import type { Page } from "playwright";
import { describe, expect, inject, test } from "vitest";
import { readProps } from "../lib/props";
import { DESKTOP, open, PHONE, useBrowser } from "./open";

const url = inject("url");
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const articles = globSync("*.mdx", { cwd: join(import.meta.dirname, "../content/docs") }).map(
  (name) => `/${name.replace(/\.mdx$/, "").replace(/^index$/, "")}`,
);
const checks = ["install", "examples", "unused/server", "unused/client", "csp"].map(
  (name) => `/checks/${name}`,
);

useBrowser();

async function findViolations(page: Page) {
  // Not a script tag, which the policy of /checks/csp would stop.
  await page.evaluate(axe);
  const { violations } = await page.evaluate(
    () =>
      (window as unknown as { axe: { run(options: object): Promise<AxeResults> } }).axe.run({
        rules: { "target-size": { enabled: true } },
      }) as Promise<AxeResults>,
  );
  return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`));
}

describe.each(["light", "dark"] as const)("%s", (colorScheme) => {
  test.each([...articles, ...checks])("%s fits on a phone and axe finds nothing", async (path) => {
    const { page, problems, close } = await open(url + path, { colorScheme });
    expect(await page.evaluate(() => document.documentElement.lang)).toBe("ko");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
    expect(await findViolations(page)).toEqual([]);
    expect(problems).toEqual([]);
    await close();
  });
});

test.each(articles)("%s on a wide screen: axe finds nothing", async (path) => {
  const { page, problems, close } = await open(url + path, { viewport: DESKTOP });
  expect(await findViolations(page)).toEqual([]);
  expect(problems).toEqual([]);
  await close();
});

test("no link in an article or in the menu leads nowhere", async () => {
  const links = new Set<string>();
  const waiting = articles.values();
  const collectLinks = async () => {
    for (const path of waiting) {
      const { page, close } = await open(url + path, { viewport: DESKTOP });
      const found = await page.evaluate(() =>
        [...document.querySelectorAll("a[href]")].map((it) => (it as HTMLAnchorElement).href),
      );
      for (const link of found) if (link.startsWith(url)) links.add(link);
      await close();
    }
  };
  // Most of the time is spent waiting until the network of a page is quiet, so four are open at
  // once. Not all of them, because the other test files need the processor too.
  await Promise.all(Array.from({ length: 4 }, collectLinks));
  expect(links.size).toBeGreaterThan(articles.length);

  const pages = new Map<string, { status: number; html: string }>();
  const broken: string[] = [];
  for (const link of links) {
    const address = link.replace(/#.*/, "");
    let target = pages.get(address);
    if (!target) {
      const response = await fetch(address);
      target = { status: response.status, html: await response.text() };
      pages.set(address, target);
    }
    const id = decodeURIComponent(new URL(link).hash.slice(1));
    if (target.status !== 200) broken.push(`${link} answers ${target.status}`);
    else if (id && !target.html.includes(`id="${id}"`)) broken.push(`${link} has no such id`);
  }
  expect(broken).toEqual([]);
});

test("the tables in the built page are what the code says", async () => {
  const { page, close } = await open(`${url}/icon-button`);
  for (const component of ["IconButton", "Icon"]) {
    const rows = page.locator(`[data-props-of=${component}] > [data-prop]`);
    const shown = await rows.evaluateAll((elements) =>
      elements.map((element) => element.textContent),
    );
    const props = await readProps(component);
    expect(shown).toEqual(
      props.map(
        ({ name, type, isRequired, description, default: initial }) =>
          `${name}${isRequired ? "필수" : ""}${type}${initial ? `기본값 ${initial}` : ""}${description.replaceAll("`", "")}`,
      ),
    );
  }
  await close();
});

test("the words of Fumadocs are Korean, and the search finds Korean text", async () => {
  const { page, close } = await open(`${url}/button`, { viewport: DESKTOP });
  await expect.poll(() => page.getByText("이 글의 목차").count()).toBeGreaterThan(0);
  const names = await page.evaluate(() =>
    // The buttons in the examples are ours, and some show the name of a value.
    [...document.querySelectorAll("button:not([data-example] *)")].map(
      (it) => it.getAttribute("aria-label") ?? it.textContent ?? "",
    ),
  );
  expect(names.filter((name) => !/[가-힣]/.test(name))).toEqual([]);

  await page.getByRole("button", { name: /^검색/ }).first().click();
  const field = page.getByRole("dialog").getByRole("textbox").or(page.getByRole("combobox"));
  await expect.poll(() => field.getAttribute("placeholder")).toBe("검색");
  await field.fill("처리 중");
  const results = page.getByRole("dialog").locator("button, a, [role=option]");
  await expect.poll(async () => (await results.allTextContents()).join()).toContain("버튼");
  await field.fill("없는낱말입니다");
  await expect.poll(() => page.getByRole("dialog").textContent()).toContain("찾은 글이 없습니다");
  await close();
});

test("the whole site follows the theme of tidebase, also after a reload", async () => {
  const { page, problems, close } = await open(`${url}/theme`, { viewport: DESKTOP });
  /** An example is on the background of a product, and the site around it has no color. */
  const backgrounds = () =>
    page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement("div"));
      probe.style.background = "var(--tide-color-bg-page)";
      const [product, example, site, menu] = [
        probe,
        document.querySelector("[data-example]")!,
        document.body,
        document.querySelector("#nd-sidebar")!,
      ].map((it) => getComputedStyle(it).backgroundColor);
      probe.remove();
      return { product, example, site, menu };
    });
  const light = await backgrounds();
  expect(light).toEqual({
    product: light.product,
    example: light.product,
    site: "rgb(255, 255, 255)",
    menu: "rgb(255, 255, 255)",
  });
  const example = page.locator('[data-example="theme/picker"]');
  await example.getByRole("button", { name: "어둡게" }).click();
  // Fumadocs fades the menu.
  await expect.poll(async () => (await backgrounds()).menu).toBe("rgb(22, 22, 22)");
  const dark = await backgrounds();
  expect(dark.product).not.toBe(light.product);
  expect(dark).toEqual({
    product: dark.product,
    example: dark.product,
    site: "rgb(22, 22, 22)",
    menu: "rgb(22, 22, 22)",
  });
  await page.reload();
  expect(await backgrounds()).toEqual(dark);
  // The switch in the side bar follows as well.
  await expect
    .poll(() =>
      page
        .locator('button[aria-pressed="true"]')
        .evaluateAll((all) => all.map((it) => it.ariaLabel)),
    )
    .toEqual(["어둡게", "어둡게"]);
  const saved = (await page.context().cookies()).map(({ name, value }) => `${name}=${value}`);
  expect(saved).toEqual([`${themeCookieName}=dark`]);
  expect(problems).toEqual([]);
  await close();
});

test("an address without an article says so in Korean", async () => {
  const response = await fetch(`${url}/slider`);
  expect(response.status).toBe(404);
  expect(await response.text()).toContain("없는 글입니다");
});
