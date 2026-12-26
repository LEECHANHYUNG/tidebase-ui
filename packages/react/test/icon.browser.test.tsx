import { Icon } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { afterEach, expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { expectAccessible } from "./axe.ts";
import { Icons, OwnIcon, tones } from "./fixture.tsx";
import { container, hydrateFully, render } from "./render.tsx";

afterEach(() => {
  delete document.documentElement.dataset.theme;
  document.documentElement.removeAttribute("style");
});

const image = (name: string) => page.getByRole("img", { name, exact: true });
const svgOf = (element: Element) => element.querySelector("svg")!;

test("with a label it is an image with that name, and without one nobody hears of it", async () => {
  render(
    <>
      <Icon label="Food">
        <Plus />
      </Icon>
      <Icon data-testid="silent">
        <OwnIcon />
      </Icon>
      <Icon label="" data-testid="empty">
        <Plus />
      </Icon>
    </>,
  );
  await expect.element(image("Food")).toBeVisible();
  expect(page.getByRole("img").elements()).toHaveLength(1);
  for (const name of ["silent", "empty"]) {
    await expect.element(page.getByTestId(name)).toHaveAttribute("aria-hidden", "true");
  }
});

test("an icon of Lucide and one of the product get the same size, and grow with the text", async () => {
  render(
    (["small", "medium"] as const).map((size) => (
      <p key={size}>
        <Icon size={size} label={`lucide ${size}`}>
          <Plus />
        </Icon>
        <Icon size={size} label={`own ${size}`}>
          <OwnIcon />
        </Icon>
      </p>
    )),
  );
  const sides = (name: string) => {
    const { width, height } = svgOf(image(name).element()).getBoundingClientRect();
    return [width, height];
  };
  await expect.element(image("own medium")).toBeVisible();
  for (const [size, side] of [["small", 16] as const, ["medium", 22] as const]) {
    expect(sides(`lucide ${size}`)).toEqual([side, side]);
    expect(sides(`own ${size}`)).toEqual([side, side]);
  }
  document.documentElement.style.fontSize = "200%";
  expect(sides("own medium")).toEqual([44, 44]);
});

test("it has the color of its tone, or else of the text around it", async () => {
  render(
    <p style={{ color: "rgb(1, 2, 3)" }}>
      <Icon label="none">
        <Plus />
      </Icon>
      {tones.map((tone) => (
        <Icon key={tone} tone={tone} label={tone}>
          <Plus />
        </Icon>
      ))}
    </p>,
  );
  const colorOf = (name: string) => getComputedStyle(svgOf(image(name).element())).stroke;
  await expect.element(image("none")).toBeVisible();
  expect(colorOf("none")).toBe("rgb(1, 2, 3)");
  for (const tone of tones) {
    const probe = container.appendChild(document.createElement("i"));
    probe.style.color = `var(--tide-color-text-${tone})`;
    expect(colorOf(tone)).toBe(getComputedStyle(probe).color);
  }
  expect(new Set(tones.map(colorOf)).size).toBe(tones.length);
});

test("`hidden` takes it off the page, and the rest reaches the tag", async () => {
  render(
    <>
      <Icon hidden data-testid="hidden">
        <Plus />
      </Icon>
      <Icon className="mine" id="own" label="Food">
        <Plus />
      </Icon>
    </>,
  );
  await expect.element(image("Food")).toHaveClass("mine");
  await expect.element(image("Food")).toHaveAttribute("id", "own");
  expect(getComputedStyle(page.getByTestId("hidden").element()).display).toBe("none");
});

test.each(["light", "dark"])("axe finds nothing, %s", async (theme) => {
  document.documentElement.dataset.theme = theme;
  render(<Icons />);
  await expect.element(image("own")).toBeVisible();
  await expectAccessible(container);
});

test("server HTML has no inline styles and hydrates without a warning", async () => {
  const html = await commands.renderOnServer("icons");
  expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
  expect(html.match(/role="img"/g)).toHaveLength(tones.length + 1);
  const problems = await hydrateFully(html, <Icons />);
  await expect.element(image("own")).toBeVisible();
  expect(problems).toEqual([]);
});

test("the check above does notice a mismatch", async () => {
  const html = await commands.renderOnServer("icons");
  const other = html.replace('aria-label="danger"', 'aria-label="other"');
  expect(await hydrateFully(other, <Icons />)).not.toEqual([]);
});
