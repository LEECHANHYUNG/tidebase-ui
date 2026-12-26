import { startNext } from "@tidebase-ui/build/start-next";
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
beforeAll(async () => {
  install = await readCode("");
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
