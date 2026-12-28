import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { markPaths } from "../lib/mark.ts";

// Draws the icons of the site from its mark and the color of the brand. Next.js finds them by
// their names, and because they are directly in `app` it links to them from every root layout.

const app = join(import.meta.dirname, "../app");
const tokens = readFileSync(
  fileURLToPath(import.meta.resolve("@tidebase-ui/tokens/tokens.css")),
  "utf8",
);

const browser = await chromium.launch();
const page = await browser.newPage();

/** The color of the brand as `#rrggbb`, which every browser that shows an icon can read. */
async function readBrand(theme: "light" | "dark"): Promise<string> {
  await page.setContent(`<html data-theme="${theme}"><style>${tokens}</style></html>`);
  return page.evaluate(() => {
    const context = document.createElement("canvas").getContext("2d");
    if (!context) throw new Error("This browser cannot draw.");
    const style = getComputedStyle(document.documentElement);
    context.fillStyle = style.getPropertyValue("--tide-color-text-brand");
    context.fillRect(0, 0, 1, 1);
    const [...channels] = context.getImageData(0, 0, 1, 1).data.slice(0, 3);
    return `#${channels.map((it) => it.toString(16).padStart(2, "0")).join("")}`;
  });
}

const [light, dark] = [await readBrand("light"), await readBrand("dark")];

/**
 * The mark on white, because a picture cannot know what it will be on. From a canvas and not a
 * screenshot, which leaves out the channel for transparency when nothing is transparent: Next.js
 * cannot build with such a picture in an .ico file.
 */
async function draw(size: number, markSize = size): Promise<Buffer> {
  const address = await page.evaluate(
    ({ size, markSize, color, paths }) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot draw.");
      context.fillStyle = "white";
      context.fillRect(0, 0, size, size);
      const margin = (size - markSize) / 2;
      context.translate(margin, margin);
      context.scale(markSize / 32, markSize / 32);
      context.fillStyle = color;
      for (const path of paths) context.fill(new Path2D(path));
      return canvas.toDataURL("image/png");
    },
    { size, markSize, color: light, paths: markPaths },
  );
  return Buffer.from(address.slice(address.indexOf(",") + 1), "base64");
}

/** An .ico file is a list of where each picture is, and then the pictures. */
function toIco(pictures: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * pictures.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pictures.length, 4);
  let offset = header.length;
  for (const [index, { size, png }] of pictures.entries()) {
    const entry = 6 + 16 * index;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  }
  return Buffer.concat([header, ...pictures.map(({ png }) => png)]);
}

const paths = markPaths.map((path) => `<path d="${path}"/>`).join("");
writeFileSync(
  join(app, "icon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>path{fill:${light}}@media (prefers-color-scheme:dark){path{fill:${dark}}}</style>${paths}</svg>\n`,
);
const pictures = [];
for (const size of [16, 32, 48]) pictures.push({ size, png: await draw(size) });
writeFileSync(join(app, "favicon.ico"), toIco(pictures));
// A phone cuts the corners off itself, so the mark stays away from them.
writeFileSync(join(app, "apple-icon.png"), await draw(180, 128));

await browser.close();
