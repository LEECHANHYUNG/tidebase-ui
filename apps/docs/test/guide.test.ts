import { startNext } from "@tidebase-ui/build/start-next";
import { themeCookieName, themeScriptHash } from "@tidebase-ui/react";
import type { Page } from "playwright";
import { afterAll, beforeAll, describe, expect, inject, test } from "vitest";
import { build, type Files, newApps } from "./new-app";
import { open, useBrowser } from "./open";

// What a reader does with the articles: copies their code into a new app. This site cannot
// show whether that works, because it has Tailwind and settings of its own.

type Code = { heading: string; file: string; code: string };

/** The code in a built article, with the heading above it and the name of its file. */
async function readCode(article: string): Promise<Code[]> {
  const { page, close } = await open(`${inject("url")}${article}`);
  const found = await page.evaluate(() => {
    let heading = "";
    return [...document.querySelectorAll("#nd-page :is(h2, h3, figure:has(pre))")].flatMap((it) => {
      if (it.localName !== "figure") {
        heading = it.querySelector("a")?.textContent ?? "";
        return [];
      }
      const file = it.querySelector("figcaption")?.textContent ?? "";
      return [{ heading, file, code: it.querySelector("pre")!.textContent ?? "" }];
    });
  });
  await close();
  return found;
}

async function readText(article: string) {
  const { page, close } = await open(`${inject("url")}${article}`);
  const text = await page.locator("#nd-page").innerText();
  await close();
  return text;
}

/** Puts the code into files. Code for a file that is there already goes to its end. */
function toFiles(all: Code[]): Files {
  const files: Files = {};
  for (const { file, code } of all) {
    const path = file === "proxy.ts" ? file : `app/${file}`;
    files[path] = path in files ? `${files[path]}\n\n${code}` : code;
  }
  return files;
}

const pageWith = (content: string) => `import { Button } from "@tidebase-ui/react";
export default function Page() {
  return <main>${content}</main>;
}
`;
const page = pageWith(
  '<Button>저장</Button> <Button className="mt-4">취소</Button> <Button pending>보내기</Button>',
);

/** What a page of the app looks like. */
async function look(url: string) {
  const { page, problems, close } = await open(url);
  const { background, ...rest } = await page.evaluate(() => {
    const [save, cancel] = [...document.querySelectorAll("button")].map((it) =>
      getComputedStyle(it),
    );
    return {
      background: save!.backgroundColor,
      padding: save!.paddingInlineStart,
      margin: cancel!.marginTop,
      status: document.querySelector("button[aria-disabled=true]")!.textContent,
    };
  });
  await close();
  return { ...rest, isFilled: background !== "rgba(0, 0, 0, 0)", problems };
}

const apps = newApps([
  "@tailwindcss/postcss",
  "@types/node",
  "@types/react",
  "@types/react-dom",
  "next",
  "pretendard",
  "react",
  "react-dom",
  "tailwindcss",
  "typescript",
]);
afterAll(apps.remove);
useBrowser();

let install: Code[];
let theme: Code[];
beforeAll(async () => {
  install = await readCode("/install");
  theme = await readCode("/theme");
});

const isForTailwind = ({ code }: Code) => code.includes('@import "tailwindcss"');
const isStep = (step: number) => (it: Code) => it.heading.startsWith(`${step}.`);
const isLayout = ({ file }: Code) => file === "layout.tsx";

/** The files of the article about installing, for an app with or without Tailwind. */
function installed(tailwind: boolean): Files {
  const order = install.filter(isStep(2)).filter((it) => it.file.endsWith(".css"));
  return toFiles([
    ...order.filter((it) => isForTailwind(it) === tailwind),
    ...install.filter(isStep(3)),
    ...install.filter(isLayout),
  ]);
}

async function visit<T>(app: string, mode: "dev" | "start", look: (url: string) => Promise<T>) {
  const server = await startNext(app, mode);
  try {
    return await look(server.url);
  } finally {
    await server.stop();
  }
}

const good = {
  isFilled: true,
  padding: "24px",
  margin: "0px",
  status: "보내기처리 중",
  problems: [],
};

describe("installing in an app without Tailwind", () => {
  let app: string;
  beforeAll(() => {
    app = apps.add("plain", { ...installed(false), "app/page.tsx": page });
  });

  test("next dev", async () => {
    expect(await visit(app, "dev", look)).toEqual(good);
  });
  test.each([["--turbopack"], ["--webpack"]])(
    "next build %s",
    async (bundler) => {
      build(app, bundler);
      expect(await visit(app, "start", look)).toEqual(good);
    },
    120_000,
  );
});

describe("installing in an app with Tailwind", () => {
  const postcss = 'export default { plugins: { "@tailwindcss/postcss": {} } };';
  const files = (): Files => ({
    ...installed(true),
    "app/page.tsx": page,
    "postcss.config.mjs": postcss,
  });

  test("the code of both steps works as it is, and so do utilities", async () => {
    const app = apps.add("tailwind", files());
    build(app);
    expect(await visit(app, "start", look)).toEqual({ ...good, margin: "16px" });
  }, 120_000);

  test("CSS of the product goes into the layer that the article names", async () => {
    const { "app/globals.css": css, ...rest } = files();
    expect(css).toContain("@layer tidebase.reset {");
    const app = apps.add("tailwind-base", {
      ...rest,
      "app/globals.css": `${css!.replace("@layer tidebase.reset {", "@layer base {")}
@layer components { .own { padding: 7px } }`,
      "app/page.tsx": page.replace(
        "</main>",
        '<button className="own">제품의 버튼</button></main>',
      ),
    });
    build(app);
    const own = await visit(app, "start", async (url) => {
      expect(await look(url)).toEqual({ ...good, margin: "16px" });
      const { page, close } = await open(url);
      const button = page.getByRole("button", { name: "제품의 버튼" });
      const padding = await button.evaluate((it) => getComputedStyle(it).paddingTop);
      await close();
      return padding;
    });
    expect(own).toBe("7px");
  }, 120_000);
});

describe("following the article about the theme", () => {
  /** An app whose layout reads the cookie, as the article shows it. */
  const withCookie = (): Files => ({
    ...installed(false),
    ...toFiles(theme.filter((it) => it.heading === "쿠키를 읽는 서버 페이지")),
  });
  const save = async (page: Page, url: string) =>
    page.context().addCookies([{ name: themeCookieName, value: "dark", url }]);

  test("a layout that reads the cookie builds with the settings of a new app", async () => {
    const app = apps.add("cookie", { ...withCookie(), "app/page.tsx": page });
    build(app);
    const html = await visit(app, "start", async (url) => {
      expect(await look(url)).toEqual(good);
      const headers = { cookie: `${themeCookieName}=dark` };
      return (await fetch(url, { headers })).text();
    });
    expect(html).toMatch(/<html[^>]* data-theme="dark"/);
  }, 120_000);

  test("proxy.ts puts the policy on the first page of a product", async () => {
    const script = 'document.documentElement.dataset.unlisted = "ran"';
    const app = apps.add("csp", {
      ...withCookie(),
      ...toFiles(theme.filter((it) => it.file === "proxy.ts")),
      // React draws nothing where the script writes, so it cannot hide that the script ran.
      "app/page.tsx": page.replace(
        "</main>",
        `<script dangerouslySetInnerHTML={{ __html: ${JSON.stringify(script)} }} /></main>`,
      ),
    });
    build(app);
    await visit(app, "start", async (url) => {
      const response = await fetch(url);
      expect(response.headers.get("content-security-policy")).toContain(themeScriptHash);
      expect(await response.text()).toContain("dataset.unlisted");

      const { page, problems, close } = await open("about:blank");
      await save(page, url);
      await page.goto(url, { waitUntil: "networkidle" });
      expect(await page.evaluate(() => ({ ...document.documentElement.dataset }))).toEqual({
        theme: "dark",
      });
      expect(problems).toEqual([expect.stringMatching(/Content Security Policy/)]);
      await close();
      const { problems: _, ...rest } = good;
      expect(await look(url)).toMatchObject(rest);
    });
  }, 120_000);

  test("the saved theme survives an error that takes the whole page away", async () => {
    const tag = /global-error\.tsx.*?(<html[^>]*>)/.exec(await readText("/theme"))?.[1];
    expect(tag).toBeDefined();
    const app = apps.add("error", {
      ...installed(false),
      "app/page.tsx": `import { Crash } from "./crash";
export default function Page() {
  return <Crash />;
}
`,
      "app/crash.tsx": `"use client";
import { useState } from "react";
export function Crash() {
  const [isBroken, setBroken] = useState(false);
  if (isBroken) throw new Error("crash");
  return <button type="button" onClick={() => setBroken(true)}>고장 내기</button>;
}
`,
      "app/global-error.tsx": `"use client";
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    ${tag}
      <body>
        <button type="button" onClick={() => retry()}>다시</button>
      </body>
    </html>
  );
}
`,
    });
    build(app);
    await visit(app, "start", async (url) => {
      const { page, close } = await open("about:blank");
      await save(page, url);
      await page.goto(url, { waitUntil: "networkidle" });
      const current = () => page.evaluate(() => document.documentElement.dataset.theme);
      expect(await current()).toBe("dark");
      await page.getByRole("button", { name: "고장 내기" }).click();
      await page.getByRole("button", { name: "다시" }).click();
      await page.getByRole("button", { name: "고장 내기" }).waitFor();
      expect(await current()).toBe("dark");
      await close();
    });
  }, 120_000);
});
