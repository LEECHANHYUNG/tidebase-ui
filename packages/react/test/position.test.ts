import { expect, test } from "vitest";
import { computePlacement } from "../src/behaviors/create-position.ts";

const phone = { left: 0, top: 0, width: 390, height: 664 };
const popup = { width: 180, height: 200 };
const base = { popup, visible: phone, side: "bottom", edge: "left", offset: 4, padding: 8 } as const;
const button = (left: number, top: number) => ({ left, top, width: 100, height: 44 });

test("opens under the anchor, lined up with its start", () => {
  expect(computePlacement({ ...base, anchor: button(20, 100) })).toMatchObject({ left: 20, top: 148 });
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
  expect(computePlacement({ ...base, anchor: button(290, 620) })).toMatchObject({ left: 202, top: 416 });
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

test("stays above the keyboard while iOS has moved the visual viewport", () => {
  // Layout viewport 664 high. The keyboard leaves 330 visible, starting at 210.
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
  const result = computePlacement({ ...base, visible, popup: { width: 179, height: 200 }, anchor: button(20, 100) });
  expect(result.left).toBe(158);
  expect(result.top).toBe(308);
});
