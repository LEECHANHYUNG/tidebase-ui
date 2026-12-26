import { Button, IconButton } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { OwnIcon } from "./fixture.tsx";
import { TAB } from "./keys.ts";
import { container, render } from "./render.tsx";

const link = <a href="#history" />;

/** What a state has to look like, in the colors the user picked for the whole system. */
const states = [
  { state: "normal", props: {}, color: "ButtonText", border: "ButtonBorder" },
  { state: "pending", props: { pending: true }, color: "ButtonText", border: "ButtonBorder" },
  { state: "disabled", props: { disabled: true }, color: "GrayText", border: "GrayText" },
  { state: "link", props: { render: link }, color: "LinkText", border: "LinkText" },
  {
    state: "disabled link",
    props: { render: link, disabled: true },
    color: "GrayText",
    border: "GrayText",
  },
];

/**
 * WebKit only turns on the media query and leaves every color as it is. There, a button keeps
 * its own look, except for what our CSS changes itself: the colors of the disabled state.
 */
const replacesColors = CSS.supports("forced-color-adjust", "none");
const own = { color: "var(--tide-color-text-on-bold)", border: "transparent" };
const expected = (it: (typeof states)[number]) =>
  replacesColors || it.props.disabled ? { color: it.color, border: it.border } : own;

describe("high contrast mode", () => {
  beforeEach(() => commands.emulateMedia({ forcedColors: "active" }));
  afterEach(() => commands.emulateMedia({ forcedColors: "none" }));

  /** What a color of the system is right now. */
  function read(systemColor: string): string {
    const probe = container.appendChild(document.createElement("i"));
    probe.style.color = systemColor;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }
  const find = (name: string) => container.querySelector(`[data-testid="${name}"]`)!;
  const named = (name: string) => ({ "data-testid": name }) as object;

  test("the colors below can be told apart, or comparing them would prove nothing", () => {
    expect(matchMedia("(forced-colors: active)").matches).toBe(true);
    const looks = states.map(expected);
    const colors = ["Canvas", ...new Set(looks.map(({ color }) => color))].map(read);
    expect(colors.length).toBe(replacesColors ? 4 : 3);
    expect(new Set(colors).size).toBe(colors.length);
    for (const { border } of looks) expect(read(border)).not.toBe(read("Canvas"));
  });

  test.each(states)("$state: the border, the text and the icon show", async (it) => {
    render(
      <>
        <Button {...it.props} {...named("button")}>
          Save
        </Button>
        <IconButton {...it.props} label="Add" {...named("lucide")}>
          <Plus />
        </IconButton>
        <IconButton {...it.props} label="Own" {...named("own")}>
          <OwnIcon />
        </IconButton>
      </>,
    );
    await expect.element(page.getByTestId("own")).toBeVisible();
    const look = expected(it);
    for (const name of ["button", "lucide", "own"]) {
      const { color, backgroundColor, borderColor, borderStyle, borderWidth } = getComputedStyle(
        find(name),
      );
      expect({ name, color, borderColor, borderStyle, borderWidth }).toEqual({
        name,
        color: read(look.color),
        borderColor: read(look.border),
        borderStyle: "solid",
        borderWidth: "1px",
      });
      expect(borderColor).not.toBe(backgroundColor);
      // Without a border, the background is all that shows the shape.
      if (look === own)
        expect([read("Canvas"), read("transparent")]).not.toContain(backgroundColor);
    }
    // The first <svg>, because a pending button has a second one.
    expect(getComputedStyle(find("lucide").querySelector("svg")!).stroke).toBe(read(look.color));
    expect(getComputedStyle(find("own").querySelector("svg")!).fill).toBe(read(look.color));
  });

  test("the focus ring shows on everything that can have focus", async () => {
    render(
      states.flatMap(({ state, props }) => [
        <Button key={state} {...props} {...named(state)}>
          Save
        </Button>,
        <IconButton key={`${state} icon`} {...props} label="Add" {...named(`${state} icon`)}>
          <Plus />
        </IconButton>,
      ]),
    );
    await expect.element(page.getByTestId("normal icon")).toBeVisible();
    for (const name of ["normal", "normal icon", "pending", "pending icon", "link", "link icon"]) {
      await userEvent.keyboard(TAB);
      expect(document.activeElement).toBe(find(name));
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(find(name));
      expect({ outlineStyle, outlineWidth }).toEqual({
        outlineStyle: "solid",
        outlineWidth: "3px",
      });
      expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(outlineColor);
    }
  });
});
