import {
  AmountField,
  Badge,
  Banner,
  BottomTabs,
  BottomTabsItem,
  Button,
  Card,
  Checkbox,
  CheckboxGroup,
  Field,
  FilterChips,
  FilterChipsItem,
  IconButton,
  ListItem,
  ListItemGroup,
  ProgressBar,
  SegmentedControl,
  SegmentedControlItem,
  Skeleton,
  SkeletonGroup,
  Switch,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
  Textarea,
  TextField,
} from "@tidebase-ui/react";
import { closeToast, showToast, Toast } from "@tidebase-ui/react/experimental";
import { Plus } from "lucide-react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { OwnIcon, Question, WholeMenu } from "./fixture.tsx";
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

    test("an amount: the border, the digits and the unit show", async () => {
      const amount = (name: string, props: object, error?: string) => (
        <Field key={name} label={name} error={error}>
          <AmountField defaultValue={18500} {...named(name)} {...props} />
        </Field>
      );
      render(
        <>
          {amount("normal", {})}
          {amount("read-only", { readOnly: true })}
          {amount("disabled", { disabled: true })}
          {amount("invalid", {}, "Too much.")}
        </>,
      );
      await expect.element(page.getByTestId("invalid")).toBeVisible();
      for (const name of ["normal", "read-only", "disabled", "invalid"]) {
        const { color, borderColor, borderStyle, borderWidth } = getComputedStyle(find(name));
        expect(borderStyle).toBe("solid");
        expect(Number.parseFloat(borderWidth)).toBeGreaterThanOrEqual(1);
        expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(borderColor);
        expect(color).toBe(read(name === "disabled" ? "GrayText" : "FieldText"));
        const unit = getComputedStyle(find(name).nextElementSibling!);
        expect(unit.color).toBe(read(name === "disabled" ? "GrayText" : "CanvasText"));
      }
    });

    test.each([
      ["TextField", TextField],
      ["AmountField", AmountField],
    ])("the focus ring shows on %s", async (_name, Control) => {
      render(<Control aria-label="Shop" {...named("shop")} />);
      await page.getByTestId("shop").click();
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(find("shop"));
      expect({ outlineStyle, outlineWidth }).toEqual({
        outlineStyle: "solid",
        outlineWidth: "3px",
      });
      expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(outlineColor);
    });
  });

  describe("checkboxes and switches", () => {
    /** What shows through where there is no color. */
    const seen = (color: string) => (color === "rgba(0, 0, 0, 0)" ? read("Canvas") : color);
    /** Everything there is to see of one, in the colors that the browser draws. */
    function look(name: string) {
      const [box, inner] = [...find(name).parentElement!.children].slice(1);
      const frame = getComputedStyle(box!);
      const thumb = inner && getComputedStyle(inner);
      const marks = [...find(name).parentElement!.querySelectorAll("svg")];
      return {
        border: frame.borderColor,
        width: Number.parseFloat(frame.borderWidth),
        style: frame.borderStyle,
        background: seen(frame.backgroundColor),
        marks: marks.map((it) => it.checkVisibility()),
        mark: getComputedStyle(
          (marks.find((it) => it.checkVisibility()) ?? marks[0])!.firstElementChild!,
        ).stroke,
        thumb: thumb && { color: seen(thumb.backgroundColor), at: thumb.left },
      };
    }
    const ui = (
      <>
        {[Checkbox, Switch].map((Control) => {
          const kind = Control === Checkbox ? "checkbox" : "switch";
          return (
            <div key={kind}>
              <Control aria-label="1" {...named(`${kind} off`)} />
              <Control aria-label="2" defaultChecked {...named(`${kind} on`)} />
              <Control aria-label="3" readOnly defaultChecked {...named(`${kind} read-only`)} />
              <Control aria-label="4" disabled {...named(`${kind} disabled`)} />
              <Control aria-label="5" disabled defaultChecked {...named(`${kind} disabled on`)} />
              <Field label="6" error="Not now.">
                <Control {...named(`${kind} invalid`)} />
              </Field>
            </div>
          );
        })}
        <Checkbox aria-label="7" indeterminate {...named("checkbox mixed")} />
        <Checkbox aria-label="8" indeterminate disabled {...named("checkbox disabled mixed")} />
      </>
    );

    test("on, off, mixed and disabled can be told apart", async () => {
      render(ui);
      await expect.element(page.getByTestId("checkbox disabled mixed")).toBeInTheDocument();
      // The colors fade in.
      await expect.poll(() => look("switch on").background).toBe(read("SelectedItem"));
      for (const kind of ["checkbox", "switch"]) {
        const names = ["off", "on", "read-only", "disabled", "disabled on", "invalid"];
        const looks = names.map((name) => look(`${kind} ${name}`));
        const [off, on, readOnly, disabled, disabledOn, invalid] = looks;
        // None of them is only there because of a color that the system has replaced.
        for (const it of looks) {
          expect(it.style).toBe("solid");
          expect(it.width).toBeGreaterThanOrEqual(1);
          expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(it.border);
          if (it.thumb) expect(it.thumb.color).not.toBe(it.background);
          // The mark lies on the thumb of a switch, and right on a checkbox.
          expect(it.mark).not.toBe(it.thumb?.color ?? it.background);
        }
        const isOn = (it: ReturnType<typeof look>) => it.marks[0];
        expect(looks.map(isOn)).toEqual([false, true, true, false, true, false]);
        if (kind === "switch") {
          expect(on!.thumb!.at).not.toBe(off!.thumb!.at);
          expect(disabledOn!.thumb!.at).not.toBe(disabled!.thumb!.at);
        }
        expect(on!.background).toBe(read("SelectedItem"));
        expect(readOnly!.background).not.toBe(on!.background);
        expect([disabled!.border, disabledOn!.border]).toEqual([
          read("GrayText"),
          read("GrayText"),
        ]);
        expect(off!.border).not.toBe(read("GrayText"));
        expect(invalid!.width).toBeGreaterThan(off!.width);
      }
      expect(look("checkbox mixed").marks).toEqual([false, true]);
      expect(look("checkbox mixed").background).toBe(read("SelectedItem"));
      expect(look("checkbox disabled mixed").marks).toEqual([false, true]);
      expect(look("checkbox disabled mixed").border).toBe(read("GrayText"));
    });

    test("an error takes nothing away: on, mixed and off still look different", async () => {
      const boxes = (error?: string) => {
        const id = (name: string) => named(error ? `${name} invalid` : name);
        return (
          <div key={error ?? ""}>
            <Field label="all" error={error}>
              <CheckboxGroup defaultValue={["on"]}>
                <Field label="off">
                  <Checkbox value="off" {...id("group off")} />
                </Field>
                <Field label="on">
                  <Checkbox value="on" {...id("group on")} />
                </Field>
                <Field label="mixed">
                  <Checkbox value="mixed" indeterminate {...id("group mixed")} />
                </Field>
              </CheckboxGroup>
            </Field>
            {[
              <Checkbox key="0" {...id("off")} />,
              <Checkbox key="1" defaultChecked {...id("on")} />,
              <Checkbox key="2" indeterminate {...id("mixed")} />,
              <Checkbox key="3" readOnly defaultChecked {...id("read-only")} />,
              <Switch key="4" {...id("switch off")} />,
              <Switch key="5" defaultChecked {...id("switch on")} />,
              <Switch key="6" readOnly defaultChecked {...id("switch read-only")} />,
            ].map((it) => (
              <Field key={it.key} label={String(it.key)} error={error}>
                {it}
              </Field>
            ))}
          </div>
        );
      };
      render([boxes(), boxes("Not now.")]);
      await expect.element(page.getByTestId("switch on invalid")).toBeInTheDocument();
      // The colors fade in.
      await expect.poll(() => look("switch on").background).toBe(read("SelectedItem"));
      await new Promise((done) => setTimeout(done, 300));
      const names = [
        ...["group off", "group on", "group mixed", "off", "on", "mixed", "read-only"],
        ...["switch off", "switch on", "switch read-only"],
      ];
      for (const name of names) {
        const fine = look(name);
        const wrong = look(`${name} invalid`);
        for (const it of [fine, wrong]) {
          if (it.thumb) expect(it.thumb.color, name).not.toBe(it.background);
          if (it.marks.includes(true)) {
            expect(it.mark, name).not.toBe(it.thumb?.color ?? it.background);
          }
        }
        // Everything is as without the error, except for the border around it.
        const { border: _, width: __, ...rest } = wrong;
        expect(fine, name).toMatchObject(rest);
        expect(wrong.width, name).toBeGreaterThan(fine.width);
        // A thicker border shows only if it has another color than what is on either side.
        expect([wrong.background, read("Canvas")], name).not.toContain(wrong.border);
      }
      for (const name of ["on", "mixed", "group on", "group mixed", "switch on"]) {
        expect(look(`${name} invalid`).background, name).toBe(read("SelectedItem"));
      }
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
      await expect.element(page.getByTestId("checkbox off")).toBeInTheDocument();
      // Firefox would start at the place of the last click, in another test.
      (find("before") as HTMLElement).focus();
      for (const name of ["checkbox off", "checkbox on", "checkbox read-only"]) {
        await userEvent.keyboard(TAB);
        expect(document.activeElement).toBe(find(name));
        expectRing(name);
      }
      (find("switch off") as HTMLElement).focus();
      expectRing("switch off");
      await userEvent.keyboard(TAB);
      expectRing("switch on");
    });

    function expectRing(name: string) {
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(
        find(name).nextElementSibling!,
      );
      expect({ outlineStyle, outlineWidth }).toEqual({
        outlineStyle: "solid",
        outlineWidth: "3px",
      });
      expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(outlineColor);
    }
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

  test("a dialog: its edge and the ring around itself show", async () => {
    render(<Question defaultOpen />);
    await expect.element(page.getByRole("alertdialog")).toBeVisible();
    const dialog = page.getByRole("alertdialog").element() as HTMLElement;
    const { borderStyle, borderColor, backgroundColor } = getComputedStyle(dialog);
    expect([borderStyle, borderColor]).toEqual(["solid", read("CanvasText")]);
    expect(backgroundColor).toBe(read("Canvas"));
    await userEvent.keyboard(TAB);
    dialog.focus();
    const { outlineStyle, outlineColor } = getComputedStyle(dialog);
    expect(outlineStyle).toBe("solid");
    expect([read("Canvas"), "rgba(0, 0, 0, 0)"]).not.toContain(outlineColor);
    const cross = dialog.querySelector("svg path") as SVGPathElement;
    expect(getComputedStyle(cross).stroke).toBe(read("ButtonText"));
  });

  describe("a menu", () => {
    const item = (name: string) =>
      [...container.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((it) =>
        it.textContent?.startsWith(name),
      ) as HTMLElement;
    const styleOf = (element: Element) => getComputedStyle(element);

    beforeEach(async () => {
      render(<WholeMenu defaultOpen />);
      await expect.element(page.getByRole("menu", { name: "Entry" })).toBeVisible();
    });

    test("the edge, the items and what is out of use show", () => {
      const { borderStyle, borderColor } = styleOf(page.getByRole("menu").element());
      expect([borderStyle, borderColor]).toEqual(["solid", read("CanvasText")]);
      expect(styleOf(item("Delete")).color).toBe(read("GrayText"));
      expect(styleOf(item("Show weekends")).color).toBe(read("CanvasText"));
      expect(styleOf(page.getByRole("separator").element()).borderTopStyle).toBe("solid");
    });

    test("the mark of what is on shows, also on the item with focus", async () => {
      const mark = item("Show weekends").querySelector("svg") as SVGElement;
      const line = mark.querySelector("path") as SVGPathElement;
      expect(styleOf(mark).visibility).toBe("visible");
      expect(styleOf(line).stroke).toBe(styleOf(item("Show weekends")).color);
      expect(styleOf(item("Show holidays").querySelector("svg") as Element).visibility).toBe(
        "hidden",
      );
      item("Show weekends").focus();
      expect(styleOf(line).stroke).toBe(read("HighlightText"));
      const { backgroundColor, forcedColorAdjust } = styleOf(item("Show weekends"));
      // Otherwise the browser puts the color of the page right behind the text, which nobody
      // can read then. No style tells that it does.
      expect([backgroundColor, forcedColorAdjust]).toEqual([read("Highlight"), "none"]);
    });

    test("focus shows on every kind of item, also on one that is out of use", async () => {
      await userEvent.keyboard("{Home}");
      for (const name of ["Copy", "History", "Move to", "Delete", "Show weekends"]) {
        expect(document.activeElement).toBe(item(name));
        const { outlineStyle, outlineWidth, outlineColor } = styleOf(item(name));
        expect({ name, outlineStyle, outlineWidth, outlineColor }).toEqual({
          name,
          outlineStyle: "solid",
          outlineWidth: "3px",
          outlineColor: read("CanvasText"),
        });
        await userEvent.keyboard("{ArrowDown}");
      }
    });
  });

  describe("tabs", () => {
    const ui = (
      <>
        <a href="#before" {...named("before")}>
          Before
        </a>
        <Tabs defaultValue="on" activation="manual">
          <TabsList aria-label="Views">
            <TabsTab value="on" {...named("tab on")}>
              On
            </TabsTab>
            <TabsTab value="off" {...named("tab off")}>
              Off
            </TabsTab>
            <TabsTab value="disabled" disabled {...named("tab disabled")}>
              Disabled
            </TabsTab>
          </TabsList>
          <TabsPanel value="on" {...named("panel")}>
            Content
          </TabsPanel>
        </Tabs>
        <BottomTabs>
          {["current", "other"].map((name) => (
            <BottomTabsItem
              key={name}
              icon={<Plus />}
              current={name === "current"}
              render={link}
              {...named(name)}
            >
              {name}
            </BottomTabsItem>
          ))}
        </BottomTabs>
      </>
    );
    const invisible = () => [read("Canvas"), "rgba(0, 0, 0, 0)"];

    test("the chosen tab has its mark, and a disabled one another color", async () => {
      render(ui);
      await expect.element(page.getByTestId("tab on")).toBeVisible();
      const markOf = (name: string) => find(name).lastElementChild!;
      expect(["tab on", "tab off"].map((it) => markOf(it).checkVisibility())).toEqual([
        true,
        false,
      ]);
      expect(getComputedStyle(markOf("tab on")).backgroundColor).toBe(read("SelectedItem"));
      expect(invisible()).not.toContain(getComputedStyle(markOf("tab on")).backgroundColor);
      expect(getComputedStyle(find("tab disabled")).color).toBe(read("GrayText"));
    });

    test("the current screen has another color, with its icon, and the bar has an edge", async () => {
      render(ui);
      await expect.element(page.getByTestId("current")).toBeVisible();
      const [current, other] = ["current", "other"].map((it) => getComputedStyle(find(it)));
      expect(current!.backgroundColor).toBe(read("SelectedItem"));
      expect(current!.color).toBe(read("SelectedItemText"));
      expect(current!.backgroundColor).not.toBe(other!.backgroundColor);
      const icon = getComputedStyle(find("current").querySelector("svg")!);
      expect(icon.stroke).toBe(read("SelectedItemText"));
      const bar = getComputedStyle(find("current").closest("ul")!);
      expect([bar.outlineStyle, bar.outlineWidth]).toEqual(["solid", "1px"]);
      expect(invisible()).not.toContain(bar.outlineColor);
    });

    test("the focus ring shows", async () => {
      render(ui);
      await expect.element(page.getByTestId("other")).toBeVisible();
      (find("before") as HTMLElement).focus();
      for (const name of ["tab on", "panel", "current", "other"]) {
        await userEvent.keyboard(TAB);
        expect(document.activeElement).toBe(find(name));
        const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(find(name));
        expect([outlineStyle, outlineWidth]).toEqual(["solid", "3px"]);
        expect(invisible()).not.toContain(outlineColor);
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

  test("a toast: its edge, the text, the icon and the focus ring show", async () => {
    render(<Toast />);
    showToast({ title: "Deleted", action: { label: "Undo", onSelect() {} } });
    const region = page.getByRole("region", { name: "Notification" });
    try {
      await expect.element(region).toBeVisible();
      const invisible = [read("Canvas"), "rgba(0, 0, 0, 0)"];
      const card = getComputedStyle(region.element().firstElementChild!);
      expect([card.outlineStyle, card.outlineWidth]).toEqual(["solid", "1px"]);
      expect(invisible).not.toContain(card.outlineColor);
      expect(getComputedStyle(region.getByText("Deleted").element()).color).toBe(
        read("CanvasText"),
      );
      const close = page.getByRole("button", { name: "Close" }).element();
      expect(getComputedStyle(close.querySelector("path")!).stroke).toBe(read("ButtonText"));
      await userEvent.keyboard("{F6}");
      await expect.element(region).toHaveFocus();
      const ring = getComputedStyle(region.element());
      expect([ring.outlineStyle, ring.outlineWidth]).toEqual(["solid", "3px"]);
      expect(invisible).not.toContain(ring.outlineColor);
    } finally {
      closeToast();
    }
  });

  describe("a bar, a banner and what is loading", () => {
    const invisible = () => [read("Canvas"), "rgba(0, 0, 0, 0)"];

    test("the filled part of a bar and the edge of the empty one show", async () => {
      render(
        <>
          <ProgressBar kind="meter" label="Spent" value={40} {...named("value")} />
          <ProgressBar kind="progress" label="Upload" indeterminate {...named("endless")} />
        </>,
      );
      await expect.element(page.getByTestId("endless")).toBeVisible();
      for (const name of ["value", "endless"]) {
        const drawing = find(name).querySelector("svg")!;
        const track = getComputedStyle(drawing.parentElement!);
        expect([track.outlineStyle, track.outlineWidth]).toEqual(["solid", "1px"]);
        expect(invisible()).not.toContain(track.outlineColor);
        for (const bar of drawing.querySelectorAll("rect")) {
          const { fill } = getComputedStyle(bar);
          expect([...invisible(), track.backgroundColor]).not.toContain(fill);
          // One of the colors that the user has picked, and not the green of the brand.
          expect(fill).toBe(read("CanvasText"));
        }
      }
    });

    test("the edge, the icon and the focus ring of a banner show", async () => {
      render(
        (["info", "success", "warning", "danger"] as const).map((tone) => (
          <Banner key={tone} tone={tone} {...named(tone)}>
            {tone}
          </Banner>
        )),
      );
      await expect.element(page.getByTestId("danger")).toBeVisible();
      for (const tone of ["info", "success", "warning", "danger"]) {
        const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(find(tone));
        expect([outlineStyle, outlineWidth]).toEqual(["solid", "1px"]);
        expect(invisible()).not.toContain(outlineColor);
        for (const path of find(tone).querySelectorAll("path")) {
          expect(invisible()).not.toContain(getComputedStyle(path).stroke);
        }
      }
      const button = find("info").querySelector("button")!;
      button.focus();
      await userEvent.keyboard(`${TAB}{Shift>}${TAB}{/Shift}`);
      expect(document.activeElement).toBe(button);
      const ring = getComputedStyle(button);
      expect([ring.outlineStyle, ring.outlineWidth]).toEqual(["solid", "3px"]);
      expect(invisible()).not.toContain(ring.outlineColor);
    });

    test("the focus ring shows on a banner and a card that focus comes to", async () => {
      render(
        <>
          <Banner>First</Banner>
          <Banner {...named("banner")}>Second</Banner>
          <Card {...named("card")}>Card</Card>
        </>,
      );
      await expect.element(page.getByTestId("card")).toBeVisible();
      container.querySelector("button")!.focus();
      for (const name of ["banner", "card"]) {
        await userEvent.keyboard("{Enter}");
        await expect.poll(() => document.activeElement).toBe(find(name));
        const ring = getComputedStyle(find(name));
        expect([ring.outlineStyle, ring.outlineWidth]).toEqual(["solid", "3px"]);
        expect(invisible()).not.toContain(ring.outlineColor);
        await userEvent.keyboard(TAB);
      }
    });

    test("the place that something will take shows", async () => {
      render(
        <SkeletonGroup>
          <Skeleton {...named("text")} />
          <Skeleton variant="box" {...named("box")} />
        </SkeletonGroup>,
      );
      await expect.element(page.getByTestId("box")).toBeVisible();
      for (const look of [
        getComputedStyle(find("text"), "::before"),
        getComputedStyle(find("box")),
      ]) {
        expect([look.outlineStyle, look.outlineWidth]).toEqual(["solid", "1px"]);
        expect(invisible()).not.toContain(look.outlineColor);
      }
    });
  });
});
