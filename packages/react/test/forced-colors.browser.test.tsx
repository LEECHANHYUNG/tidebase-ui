import {
  Badge,
  Button,
  Card,
  Field,
  FilterChips,
  FilterChipsItem,
  IconButton,
  ListItem,
  ListItemGroup,
  SegmentedControl,
  SegmentedControlItem,
  Textarea,
  TextField,
} from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";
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

// WebKit says that high contrast mode is on, but leaves every color as it is. Passing there
// would not show that anything can be seen in high contrast mode.
describe.skipIf(server.browser === "webkit")("high contrast mode", () => {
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
    const colors = ["Canvas", "ButtonText", "GrayText", "LinkText"].map(read);
    expect(new Set(colors).size).toBe(colors.length);
    for (const { border } of states) expect(read(border)).not.toBe(read("Canvas"));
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
    for (const name of ["button", "lucide", "own"]) {
      const { color, backgroundColor, borderColor, borderStyle, borderWidth } = getComputedStyle(
        find(name),
      );
      expect({ name, color, borderColor, borderStyle, borderWidth }).toEqual({
        name,
        color: read(it.color),
        borderColor: read(it.border),
        borderStyle: "solid",
        borderWidth: "1px",
      });
      expect(borderColor).not.toBe(backgroundColor);
    }
    // The first <svg>, because a pending button has a second one.
    expect(getComputedStyle(find("lucide").querySelector("svg")!).stroke).toBe(read(it.color));
    expect(getComputedStyle(find("own").querySelector("svg")!).fill).toBe(read(it.color));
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

  describe("fields", () => {
    const field = (name: string, props: object, error?: string) => (
      <div key={name}>
        <Field label={name} error={error}>
          <TextField startIcon={<Plus />} defaultValue="Corner" {...named(name)} {...props} />
        </Field>
        <Field label={`${name} lines`}>
          <Textarea defaultValue="Corner" {...named(`${name} lines`)} {...props} />
        </Field>
      </div>
    );

    test("the border, the text, the icon and the error show", async () => {
      render(
        <>
          {field("normal", {})}
          {field("read-only", { readOnly: true })}
          {field("disabled", { disabled: true })}
          {field("invalid", {}, "No such shop.")}
        </>,
      );
      await expect.element(page.getByTestId("invalid lines")).toBeVisible();
      for (const name of ["normal", "read-only", "disabled", "invalid"]) {
        for (const tag of [find(name), find(`${name} lines`)]) {
          const { color, borderColor, borderStyle, borderWidth } = getComputedStyle(tag);
          expect(borderStyle).toBe("solid");
          expect(Number.parseFloat(borderWidth)).toBeGreaterThanOrEqual(1);
          expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(borderColor);
          expect(color).toBe(read(name === "disabled" ? "GrayText" : "FieldText"));
          if (name === "disabled") expect(borderColor).toBe(read("GrayText"));
        }
        const icon = getComputedStyle(find(name).parentElement!.querySelector("svg")!);
        expect(icon.stroke).toBe(read(name === "disabled" ? "GrayText" : "CanvasText"));
      }
      const error = page.getByText("No such shop.").element();
      expect(getComputedStyle(error).color).toBe(read("CanvasText"));
      expect(getComputedStyle(error.previousElementSibling!).display).not.toBe("none");
    });

    test("the focus ring shows", async () => {
      render(<TextField aria-label="Shop" {...named("shop")} />);
      await page.getByTestId("shop").click();
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(find("shop"));
      expect({ outlineStyle, outlineWidth }).toEqual({
        outlineStyle: "solid",
        outlineWidth: "3px",
      });
      expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(outlineColor);
    });
  });

  describe("things to choose", () => {
    const ui = (
      <>
        <SegmentedControl aria-label="Kind" defaultValue="on">
          <SegmentedControlItem value="on" {...named("radio on")}>
            On
          </SegmentedControlItem>
          <SegmentedControlItem value="off" {...named("radio off")}>
            Off
          </SegmentedControlItem>
          <SegmentedControlItem value="disabled" disabled {...named("radio disabled")}>
            Disabled
          </SegmentedControlItem>
        </SegmentedControl>
        <FilterChips aria-label="Kinds" defaultValue={["on", "disabled"]}>
          <FilterChipsItem value="on" {...named("chip on")}>
            On
          </FilterChipsItem>
          <FilterChipsItem value="off" {...named("chip off")}>
            Off
          </FilterChipsItem>
          <FilterChipsItem value="disabled" disabled {...named("chip disabled")}>
            Disabled
          </FilterChipsItem>
        </FilterChips>
      </>
    );

    test("the border shows, and what is chosen has another color and a mark", async () => {
      render(ui);
      await expect.element(page.getByTestId("chip disabled")).toBeVisible();
      for (const name of ["radio on", "radio off", "radio disabled", "chip on", "chip off"]) {
        const { borderColor, borderStyle, borderWidth } = getComputedStyle(find(name));
        expect(borderStyle).toBe("solid");
        expect(Number.parseFloat(borderWidth)).toBeGreaterThanOrEqual(1);
        expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(borderColor);
      }
      const isMarked = (name: string) => find(name).querySelector("svg")!.checkVisibility();
      for (const kind of ["radio", "chip"]) {
        const [on, off] = ["on", "off"].map((it) => getComputedStyle(find(`${kind} ${it}`)));
        expect(on!.backgroundColor).toBe(read("SelectedItem"));
        expect(on!.color).toBe(read("SelectedItemText"));
        expect(on!.backgroundColor).not.toBe(off!.backgroundColor);
        expect([isMarked(`${kind} on`), isMarked(`${kind} off`)]).toEqual([true, false]);
        expect(getComputedStyle(find(`${kind} disabled`)).color).toBe(read("GrayText"));
      }
      // Disabled, and still to be told from one that is off.
      expect(isMarked("chip disabled")).toBe(true);
    });

    test("the focus ring shows", async () => {
      render(
        <>
          <a href="#before" {...named("before")}>
            Before
          </a>
          {ui}
        </>,
      );
      await expect.element(page.getByTestId("chip off")).toBeVisible();
      // Firefox would start at the place of the last click, in another test.
      (find("before") as HTMLElement).focus();
      for (const name of ["radio on", "chip on", "chip off"]) {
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

  describe("a card, a badge and a list", () => {
    const ui = (
      <Card {...named("card")}>
        <Badge tone="danger" startIcon={<Plus />} {...named("badge")}>
          Over
        </Badge>
        <ListItemGroup>
          <ListItem startIcon={<Plus />} category={1} onClick={() => {}} {...named("button")}>
            Lunch
          </ListItem>
          <ListItem startIcon={<Plus />} render={link} {...named("link")}>
            Bus
          </ListItem>
        </ListItemGroup>
      </Card>
    );

    test("the edges, the text and the icons show", async () => {
      render(ui);
      await expect.element(page.getByTestId("link")).toBeVisible();
      const invisible = [read("Canvas"), "rgba(0, 0, 0, 0)"];
      const card = getComputedStyle(find("card"));
      expect([card.outlineStyle, card.outlineWidth]).toEqual(["solid", "1px"]);
      expect(invisible).not.toContain(card.outlineColor);
      const badge = getComputedStyle(find("badge"));
      expect([badge.borderStyle, badge.borderWidth]).toEqual(["solid", "1px"]);
      expect(invisible).not.toContain(badge.borderColor);
      for (const name of ["badge", "button", "link"]) {
        const icon = getComputedStyle(find(name).querySelector("svg")!);
        const { backgroundColor } = getComputedStyle(
          find(name).querySelector("svg")!.parentElement!,
        );
        expect([...invisible, backgroundColor]).not.toContain(icon.stroke);
      }
    });

    test("the focus ring shows on every row", async () => {
      render(
        <>
          <a href="#before" {...named("before")}>
            Before
          </a>
          {ui}
        </>,
      );
      await expect.element(page.getByTestId("link")).toBeVisible();
      (find("before") as HTMLElement).focus();
      for (const name of ["button", "link"]) {
        await userEvent.keyboard(TAB);
        expect(document.activeElement).toBe(find(name));
        const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(find(name));
        expect([outlineStyle, outlineWidth]).toEqual(["solid", "3px"]);
        expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(outlineColor);
      }
    });
  });
});
