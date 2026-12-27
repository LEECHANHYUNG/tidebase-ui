import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import type { CSSProperties } from "react";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { container, render } from "./render.tsx";

afterEach(() => window.scrollTo(0, 0));

const trigger = () => page.getByRole("button", { name: "Edit" });
const menu = () => page.getByRole("menu");
const box = (locator: { element(): Element }) => locator.element().getBoundingClientRect();

const frames = async (count = 3) => {
  for (let i = 0; i < count; i++) await new Promise((done) => requestAnimationFrame(done));
};

function OneMenu({ style, items = 3, at }: { style?: object; items?: number; at?: object }) {
  return (
    <Menu>
      <MenuTrigger style={{ height: 44, ...at }}>Edit</MenuTrigger>
      <MenuContent style={{ border: 0, padding: 0, ...style }}>
        {Array.from({ length: items }, (_, index) => (
          <MenuItem key={index} style={{ height: 46 }} onSelect={() => {}}>
            {`Item ${index}`}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}

async function open(ui: Parameters<typeof render>[0]) {
  render(ui);
  await trigger().click();
  await expect.element(menu()).toBeVisible();
  await frames();
}

describe("what the product says about the size and the space around it", () => {
  test("a largest height and width are kept, and can change while it is open", async () => {
    await open(<OneMenu style={{ maxHeight: 100, width: 300, maxWidth: 150 }} />);
    expect([box(menu()).width, box(menu()).height]).toEqual([150, 100]);
    render(<OneMenu style={{ maxHeight: 120, width: 300, maxWidth: 170 }} />);
    await expect.poll(() => [box(menu()).width, box(menu()).height]).toEqual([170, 120]);
    render(<OneMenu style={{ width: 300 }} />);
    await expect.poll(() => [box(menu()).width, box(menu()).height]).toEqual([300, 138]);
  });

  test("the same from a stylesheet, also in percent", async () => {
    const sheet = document.head.appendChild(document.createElement("style"));
    sheet.textContent = ".small { max-height: 100px; max-width: 50%; width: 300px }";
    try {
      render(
        <Menu>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent className="small">
            <MenuItem style={{ height: 300 }} onSelect={() => {}}>
              Item
            </MenuItem>
          </MenuContent>
        </Menu>,
      );
      await trigger().click();
      await expect.poll(() => [box(menu()).width, box(menu()).height]).toEqual([195, 100]);
    } finally {
      sheet.remove();
    }
  });

  test("a margin keeps it away from the trigger", async () => {
    await open(<OneMenu at={{ marginLeft: 40 }} style={{ margin: "12px 0 0 20px" }} />);
    expect(box(menu()).top - box(trigger()).bottom).toBeCloseTo(4 + 12, 0);
    expect(box(menu()).left - box(trigger()).left).toBeCloseTo(20, 0);
  });

  test("a margin counts above the trigger as well", async () => {
    const at = { position: "fixed", bottom: 20, left: 40 };
    await open(<OneMenu at={at} style={{ marginBlock: 12 }} />);
    expect(box(trigger()).top - box(menu()).bottom).toBeCloseTo(4 + 12, 0);
  });

  test.each<[string, CSSProperties]>([
    ["a width", { width: 900 }],
    ["a least width", { minWidth: 900 }],
    ["a largest width", { width: 900, maxWidth: 800 }],
    ["a least height", { minHeight: 2000 }],
    ["a largest height", { height: 2000, maxHeight: 1500 }],
    ["a margin", { margin: 500 }],
    ["a margin against the reading direction", { margin: -500 }],
  ])("%s does not take it off the screen", async (_name, style) => {
    await open(<OneMenu style={style} />);
    const { left, top, right, bottom } = box(menu());
    expect(left).toBeGreaterThanOrEqual(7.5);
    expect(top).toBeGreaterThanOrEqual(7.5);
    expect(right).toBeLessThanOrEqual(window.innerWidth - 7.5);
    expect(bottom).toBeLessThanOrEqual(window.innerHeight - 7.5);
  });

  test("a name of its own wins over the name of the trigger", async () => {
    render(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent aria-label="What to do">
          <MenuItem onSelect={() => {}}>Item</MenuItem>
        </MenuContent>
      </Menu>,
    );
    await trigger().click();
    await expect.element(page.getByRole("menu", { name: "What to do" })).toBeVisible();
  });
});

describe("a menu that is scrolled", () => {
  afterEach(() => page.viewport(390, 664));

  test("stays where it is when the screen, or its class, changes", async () => {
    const ui = (className: string) => (
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent className={className}>
          <MenuItem style={{ height: 1900 }} onSelect={() => {}}>
            Item
          </MenuItem>
        </MenuContent>
      </Menu>
    );
    await open(ui("one"));
    const element = menu().element();
    element.scrollTop = 900;
    await frames();
    await page.viewport(390, 604);
    await frames();
    expect(element.scrollTop).toBe(900);
    expect(box(menu()).bottom).toBeLessThanOrEqual(604 - 7.5);
    render(ui("two"));
    await expect.element(menu()).toHaveClass("two");
    await frames();
    expect(element.scrollTop).toBe(900);
  });
});

describe("CSS zoom", () => {
  test.each([0.5, 1.1, 1.25, 2])(
    "%d: it lies next to the trigger and does not move",
    async (zoom) => {
      await open(
        <div style={{ zoom, paddingLeft: 30, paddingTop: 60 }}>
          <OneMenu />
        </div>,
      );
      const seen = new Set<string>();
      for (let i = 0; i < 12; i++) {
        await frames(1);
        seen.add((menu().element() as HTMLElement).style.translate);
      }
      expect([...seen]).toHaveLength(1);
      expect(Math.abs(box(menu()).top - box(trigger()).bottom - 4 * zoom)).toBeLessThanOrEqual(1);
      expect(Math.abs(box(menu()).left - box(trigger()).left)).toBeLessThanOrEqual(1);
    },
  );

  test("a long menu ends on the screen", async () => {
    await open(
      <div style={{ zoom: 2 }}>
        <OneMenu items={20} style={{ minWidth: 500 }} />
      </div>,
    );
    const { left, top, right, bottom } = box(menu());
    expect(left).toBeGreaterThanOrEqual(7);
    expect(top).toBeGreaterThanOrEqual(7);
    expect(right).toBeLessThanOrEqual(window.innerWidth - 7);
    expect(bottom).toBeLessThanOrEqual(window.innerHeight - 7);
  });
});

describe("a trigger that is scrolled away", () => {
  const area = () => container.querySelector<HTMLElement>("[data-area]")!;
  /** A scroll area with a box in it that cuts off what sticks out, unless that is absolute. */
  const inBox = (boxStyle: object, at: object) => (
    <div data-area="" style={{ position: "relative", height: 200, overflow: "auto" }}>
      <div style={{ height: 40, overflow: "hidden", ...boxStyle }}>
        <OneMenu at={at} />
      </div>
      <div style={{ height: 1200 }} />
    </div>
  );

  test("closes the menu also when the trigger sticks out of a box with overflow", async () => {
    await open(inBox({}, { position: "absolute", top: 100, left: 20 }));
    area().scrollTop = 20;
    await frames();
    await expect.element(menu()).toBeVisible();
    area().scrollTop = 600;
    await expect.element(menu()).not.toBeInTheDocument();
  });

  test("a box that does cut it off counts", async () => {
    const isBox = { position: "relative", height: 120, overflow: "auto" } as const;
    await open(
      <div data-area="" style={isBox}>
        <div style={{ transform: "translateY(0)", height: 900 }}>
          <OneMenu at={{ position: "absolute", top: 20, left: 20 }} />
        </div>
      </div>,
    );
    area().scrollTop = 400;
    await expect.element(menu()).not.toBeInTheDocument();
  });
});
