import type { Rect } from "./create-position.ts";

export interface Point {
  x: number;
  y: number;
}

/** How long the mouse rests on what opens a submenu, in ms. Passing by opens nothing. */
export const HOVER_DELAY = 100;

/** After this long without moving, the mouse is not on its way anywhere, in ms. */
export const REST_DELAY = 300;

/** Has the mouse moved, instead of the page below it? The browser reports both. */
export const isMouseMove = (event: PointerEvent) =>
  event.pointerType === "mouse" && (event.movementX !== 0 || event.movementY !== 0);

function isInTriangle(point: Point, a: Point, b: Point, c: Point): boolean {
  const side = (from: Point, to: Point) =>
    (to.x - from.x) * (point.y - from.y) - (to.y - from.y) * (point.x - from.x);
  const sides = [side(a, b), side(b, c), side(c, a)];
  return sides.every((it) => it >= 0) || sides.every((it) => it <= 0);
}

/** Is the point between where the mouse came from and the box, wherever in it it is heading? */
export function isOnTheWay(point: Point, from: Point, box: Rect): boolean {
  const { left, top, width, height } = box;
  const [right, bottom] = [left + width, top + height];
  const corners = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
  return corners.some((corner, index) => {
    const next = corners[(index + 1) % corners.length] ?? corner;
    return isInTriangle(point, from, corner, next);
  });
}
