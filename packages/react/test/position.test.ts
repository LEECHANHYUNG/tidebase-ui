import { describe, expect, test } from "vitest";
import { computePlacement, fixedOrigin, visibleArea } from "../src/behaviors/create-position.ts";

const phone = { left: 0, top: 0, width: 390, height: 664 };
const popup = { width: 180, height: 200 };
const base = {
  popup,
  visible: phone,
  side: "bottom",
  edge: "left",
  offset: 4,
  padding: 8,
} as const;
const button = (left: number, top: number) => ({ left, top, width: 100, height: 44 });

test("opens under the anchor, lined up with its start", () => {
  expect(computePlacement({ ...base, anchor: button(20, 100) })).toMatchObject({
    left: 20,
    top: 148,
  });
});

test("lines up with the right edge when asked", () => {
  expect(computePlacement({ ...base, edge: "right", anchor: button(200, 100) }).left).toBe(120);
});

test("flips above at the bottom of the screen", () => {
  expect(computePlacement({ ...base, anchor: button(20, 600) }).top).toBe(600 - 4 - 200);
});

test("flips below when the preferred top side is too small", () => {
  expect(computePlacement({ ...base, side: "top", anchor: button(20, 50) }).top).toBe(98);
});

test("slides back inside at the right and left edges", () => {
  expect(computePlacement({ ...base, anchor: button(290, 100) }).left).toBe(390 - 8 - 180);
  expect(computePlacement({ ...base, edge: "right", anchor: button(0, 100) }).left).toBe(8);
});

test("flips and slides together in the bottom right corner", () => {
  expect(computePlacement({ ...base, anchor: button(290, 620) })).toMatchObject({
    left: 202,
    top: 416,
  });
});

test("uses the larger side and limits the height when neither side fits", () => {
  const result = computePlacement({
    ...base,
    popup: { width: 180, height: 900 },
    anchor: button(20, 400),
  });
  // 400 - 4 above the anchor, minus the 8px kept at the edge.
  expect(result).toMatchObject({ top: 8, maxHeight: 388 });
});

test("stays inside a visible area that does not start at the top", () => {
  const visible = { left: 0, top: 210, width: 390, height: 330 };
  const above = computePlacement({ ...base, visible, anchor: button(20, 480) });
  expect(above.top).toBe(480 - 4 - 200);

  const below = computePlacement({ ...base, visible, anchor: button(20, 220) });
  expect(below.top).toBe(268);
  expect(below.top + popup.height).toBeLessThanOrEqual(visible.top + visible.height - 8);
});

test("covers the anchor instead of becoming too small to use", () => {
  const visible = { left: 0, top: 100, width: 390, height: 160 };
  const result = computePlacement({ ...base, visible, anchor: button(20, 160) });
  expect(result.maxHeight).toBe(96);
  expect(result.top).toBeGreaterThanOrEqual(108);
  expect(result.top + 96).toBeLessThanOrEqual(252);
});

test("stays inside a zoomed-in view that no longer shows the anchor", () => {
  const visible = { left: 150, top: 300, width: 195, height: 332 };
  const result = computePlacement({
    ...base,
    visible,
    popup: { width: 179, height: 200 },
    anchor: button(20, 100),
  });
  expect(result.left).toBe(158);
  expect(result.top).toBe(308);
});

describe("next to the anchor, as for a submenu", () => {
  const wide = { left: 0, top: 0, width: 1024, height: 768 };
  const small = { width: 150, height: 200 };
  const beside = { ...base, visible: wide, popup: small, side: "right" } as const;

  test("lies on the side that was asked for, lined up with the top or the bottom", () => {
    const anchor = button(300, 300);
    expect(computePlacement({ ...beside, anchor })).toMatchObject({ left: 404, top: 300 });
    expect(computePlacement({ ...beside, side: "left", anchor })).toMatchObject({ left: 146 });
    expect(computePlacement({ ...beside, align: "end", anchor }).top).toBe(344 - 200);
  });

  test("goes to the other side where only that one has room", () => {
    expect(computePlacement({ ...beside, anchor: button(900, 300) }).left).toBe(900 - 4 - 150);
    expect(computePlacement({ ...beside, side: "left", anchor: button(20, 300) }).left).toBe(124);
  });

  test("moves up to stay on the screen, and can be as high as that", () => {
    const result = computePlacement({ ...beside, anchor: button(300, 700) });
    expect(result).toMatchObject({ left: 404, top: 768 - 8 - 200, maxHeight: 768 - 16 });
  });

  test.each([320, 390])("goes below where no side has room, %ipx wide", (width) => {
    const visible = { ...phone, width };
    // An item of a menu is as wide as the menu.
    const item = (left: number, top: number) => ({ left, top, width: 200, height: 46 });
    for (const side of ["left", "right"] as const) {
      const it = { ...base, side, visible, alignOffset: -8 };
      // Moving it along the edge was meant for lying next to the anchor.
      expect(computePlacement({ ...it, anchor: item(90, 100) })).toMatchObject({
        left: 90,
        top: 150,
      });
      expect(computePlacement({ ...it, anchor: item(width - 200, 600) })).toMatchObject({
        left: Math.min(width - 200, width - 8 - 180),
        top: 600 - 4 - 200,
      });
    }
  });

  test("moves along the edge that it lines up with", () => {
    const it = { ...beside, anchor: button(300, 300), alignOffset: -8 };
    expect(computePlacement(it).top).toBe(292);
    expect(computePlacement({ ...it, align: "end" }).top).toBe(344 + 8 - 200);
    const below = { ...it, side: "bottom", alignOffset: 10 } as const;
    expect(computePlacement(below).left).toBe(310);
    expect(computePlacement({ ...below, edge: "right" }).left).toBe(400 - 10 - 150);
  });
});

describe("a popup with a margin", () => {
  const margin = { top: 10, bottom: 20, left: 30, right: 40 };

  test("keeps it on the side of the anchor, and along the edge", () => {
    const anchor = button(100, 100);
    expect(computePlacement({ ...base, margin, anchor })).toMatchObject({ left: 130, top: 158 });
    const above = computePlacement({ ...base, margin, side: "top", anchor: button(100, 400) });
    expect(above.top).toBe(400 - 4 - 20 - 200);
  });

  test("counts it when it looks for room", () => {
    // It fits below by 5px, but not with a margin of 10.
    const anchor = button(100, 664 - 8 - 200 - 4 - 44 - 5);
    expect(computePlacement({ ...base, anchor }).top).toBe(anchor.top + 48);
    expect(computePlacement({ ...base, margin, anchor }).top).toBe(anchor.top - 4 - 20 - 200);
  });

  test("gives it up before it leaves the screen", () => {
    const it = { ...base, margin: { ...margin, left: 300 }, anchor: button(100, 100) };
    expect(computePlacement(it).left).toBe(390 - 8 - 180);
  });
});

/** The `translate` that puts a fixed popup in place, from raw browser readings. */
function translateFor(reading: {
  viewport: Parameters<typeof visibleArea>[0];
  scroll: { left: number; top: number };
  /** Where the popup is now, and the `translate` it has now. */
  rect: { left: number; top: number };
  translate: { left: number; top: number };
  anchor: ReturnType<typeof button>;
  height: number;
}) {
  const visible = visibleArea(reading.viewport, reading.scroll);
  const origin = fixedOrigin(reading.rect, reading.translate);
  const placed = computePlacement({
    ...base,
    visible,
    popup: { width: 100, height: reading.height },
    anchor: reading.anchor,
  });
  return { visible, origin, placed, top: placed.top - origin.top, left: placed.left - origin.left };
}

// Vertical values read in Safari on an iOS 27.3 simulator; the horizontal ones are
// made up. With the keyboard up, getBoundingClientRect() starts at the visual
// viewport there, not at the layout viewport. `offsetTop` was 330.
const iosKeyboard = {
  viewport: { pageLeft: 0, pageTop: 373, width: 402, height: 384 },
  scroll: { left: 0, top: 373 },
  rect: { left: 294, top: 7.7 },
  translate: { left: 294, top: 338 },
  anchor: button(294, 169.5),
  height: 190,
};

test("iOS with the keyboard up: opens right under the button", () => {
  const result = translateFor(iosKeyboard);
  expect(result.visible).toMatchObject({ top: 0, height: 384 });
  expect(result.origin.top).toBeCloseTo(-330.3);
  expect(result.placed.top).toBe(169.5 + 44 + 4);
  expect(result.placed.top + result.placed.maxHeight).toBe(384 - 8);
  expect(result.top).toBeCloseTo(217.5 + 330.3);
  expect(result.left).toBe(294);
});

test("iOS with the keyboard up: follows the button after scrolling 50px", () => {
  const result = translateFor({
    ...iosKeyboard,
    viewport: { ...iosKeyboard.viewport, pageTop: 423 },
    scroll: { left: 0, top: 423 },
    anchor: button(294, 119.5),
  });
  expect(result.visible.top).toBe(0);
  expect(result.placed.top).toBe(119.5 + 44 + 4);
  expect(result.placed.maxHeight).toBeGreaterThanOrEqual(190);
  expect(result.top).toBeCloseTo(167.5 + 330.3);
});

test("iOS without the keyboard: both origins are the corner of the screen", () => {
  const result = translateFor({
    ...iosKeyboard,
    viewport: { pageLeft: 0, pageTop: 0, width: 402, height: 714 },
    scroll: { left: 0, top: 0 },
    rect: { left: 0, top: 0 },
    translate: { left: 0, top: 0 },
    anchor: button(294, 300),
  });
  expect(result.visible).toEqual({ left: 0, top: 0, width: 402, height: 714 });
  expect(result.origin).toEqual({ left: 0, top: 0 });
  expect(result.top).toBe(348);
});

test("Chromium zoomed in: the visible area starts at the viewport offset", () => {
  // Read in Chromium at 1.6x, after panning and then scrolling the page.
  // `offsetTop` was 248.75.
  const result = translateFor({
    viewport: { pageLeft: 146, pageTop: 1598, width: 243.75, height: 415 },
    scroll: { left: 0, top: 1349 },
    rect: { left: 154, top: 300 },
    translate: { left: 154, top: 300 },
    anchor: button(160, 300),
    height: 190,
  });
  expect(result.visible.left).toBe(146);
  // Chromium rounds pageTop, so this is within a pixel of offsetTop.
  expect(Math.abs(result.visible.top - 248.75)).toBeLessThan(1);
  expect(result.origin).toEqual({ left: 0, top: 0 });
  expect(result).toMatchObject({ left: 160, top: 348 });
});
