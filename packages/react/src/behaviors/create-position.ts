export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PositionOptions {
  /** Preferred side. The other side is used when the popup only fits there. */
  side?: "top" | "bottom";
  /** Which edge of the anchor the popup lines up with, in reading direction. */
  align?: "start" | "end";
  /** Gap between the anchor and the popup, in px. */
  offset?: number;
  /** Gap kept between the popup and the edge of the visible area, in px. */
  padding?: number;
  /** Called when the anchor is scrolled out of sight. */
  onAnchorHidden?: () => void;
}

export interface Position {
  /** Places the popup and keeps it placed until the returned function is called. */
  start(anchor: HTMLElement, popup: HTMLElement): () => void;
}

interface PlacementInput {
  anchor: Rect;
  popup: { width: number; height: number };
  /** The area the user can see, without the on-screen keyboard. */
  visible: Rect;
  side: "top" | "bottom";
  /** Physical edge, after reading direction is resolved. */
  edge: "left" | "right";
  offset: number;
  padding: number;
}

/** Below this height a scrolling popup is unusable, so it covers its anchor instead. */
const MIN_HEIGHT = 96;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

export function computePlacement(input: PlacementInput): {
  left: number;
  top: number;
  maxHeight: number;
} {
  const { anchor, popup, visible, offset, padding } = input;
  const minTop = visible.top + padding;
  const maxBottom = visible.top + visible.height - padding;
  const anchorBottom = anchor.top + anchor.height;

  const room = {
    top: anchor.top - offset - minTop,
    bottom: maxBottom - anchorBottom - offset,
  };
  const other = input.side === "top" ? "bottom" : "top";
  const side =
    popup.height <= room[input.side] || room[input.side] >= room[other]
      ? input.side
      : other;

  const maxHeight = clamp(
    room[side],
    Math.min(MIN_HEIGHT, maxBottom - minTop),
    maxBottom - minTop,
  );
  const height = Math.min(popup.height, maxHeight);
  const top =
    side === "bottom" ? anchorBottom + offset : anchor.top - offset - height;
  const left =
    input.edge === "left"
      ? anchor.left
      : anchor.left + anchor.width - popup.width;

  return {
    left: clamp(
      left,
      visible.left + padding,
      Math.max(
        visible.left + padding,
        visible.left + visible.width - padding - popup.width,
      ),
    ),
    top: clamp(top, minTop, maxBottom - height),
    maxHeight,
  };
}

interface Point {
  left: number;
  top: number;
}

type ViewportReading = Pick<VisualViewport, "pageLeft" | "pageTop" | "width" | "height">;

/**
 * The visible area in the coordinates of getBoundingClientRect().
 * Browsers disagree on where those start. While the iOS keyboard is up it is the
 * corner of the visual viewport; in a zoomed-in Chromium it is the corner of the
 * layout viewport. `offsetTop` is only right for the second. The scroll position
 * has the same start as the rects in both, so subtracting it works everywhere.
 */
export function visibleArea(viewport: ViewportReading, scroll: Point): Rect {
  return {
    left: viewport.pageLeft - scroll.left,
    top: viewport.pageTop - scroll.top,
    width: viewport.width,
    height: viewport.height,
  };
}

/**
 * Where a fixed element without `translate` sits, in the same coordinates. This is
 * not always 0: with the iOS keyboard up it is above the visible area.
 */
export function fixedOrigin(rect: Point, translate: Point): Point {
  return { left: rect.left - translate.left, top: rect.top - translate.top };
}

function readVisibleArea(): Rect {
  const viewport = window.visualViewport;
  if (viewport) {
    return visibleArea(viewport, { left: window.scrollX, top: window.scrollY });
  }
  const { clientWidth, clientHeight } = document.documentElement;
  return { left: 0, top: 0, width: clientWidth, height: clientHeight };
}

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.left < b.left + b.width &&
    b.left < a.left + a.width &&
    a.top < b.top + b.height &&
    b.top < a.top + a.height
  );
}

/** Ancestors that can scroll the element out of sight, not counting the page. */
function clippingAncestors(element: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  let current: HTMLElement = element;
  while (getComputedStyle(current).position !== "fixed") {
    const parent = current.parentElement;
    if (!parent || parent === document.body) break;
    if (getComputedStyle(parent).overflow !== "visible") found.push(parent);
    current = parent;
  }
  return found;
}

function isVisible(
  anchor: Rect,
  clips: HTMLElement[],
  visible: Rect,
  origin: Point,
): boolean {
  // An anchor behind the keyboard or outside a zoomed-in view still counts as
  // visible, so opening the keyboard or zooming in never closes the popup.
  const { clientWidth, clientHeight } = document.documentElement;
  const page = { ...origin, width: clientWidth, height: clientHeight };
  return (
    (overlaps(anchor, page) || overlaps(anchor, visible)) &&
    clips.every((clip) => overlaps(anchor, clip.getBoundingClientRect()))
  );
}

export function createPosition(options: PositionOptions = {}): Position {
  const {
    side = "bottom",
    align = "start",
    offset = 4,
    padding = 8,
    onAnchorHidden,
  } = options;

  return {
    start(anchor, popup) {
      const clips = clippingAncestors(anchor);
      const rtl = getComputedStyle(anchor).direction === "rtl";
      const edge = (align === "start") === rtl ? "right" : "left";
      let wasVisible = false;
      let frame = 0;
      let translate: Point = { left: 0, top: 0 };

      const set = (name: string, value: string) => {
        if (popup.style.getPropertyValue(name) !== value) {
          popup.style.setProperty(name, value);
        }
      };

      // The popup sits at the corner and is moved with `translate`. Moving it with
      // `left` would narrow it near the right edge and wrap its text.
      set("position", "fixed");
      set("inset", "0px auto auto 0px");
      set("margin", "0px");
      set("box-sizing", "border-box");
      set("translate", "0px 0px");

      const update = () => {
        const visible = readVisibleArea();
        const anchorRect = anchor.getBoundingClientRect();
        set("max-width", `${visible.width - padding * 2}px`);

        // Measured on the popup itself, so moving it with a CSS `transform` or a
        // transition on `translate` would be undone. Animate an element inside it.
        const origin = fixedOrigin(popup.getBoundingClientRect(), translate);

        const { left, top, maxHeight } = computePlacement({
          anchor: anchorRect,
          popup: {
            width: popup.offsetWidth,
            // Full height of the content, even while max-height cuts it.
            height: popup.scrollHeight + popup.offsetHeight - popup.clientHeight,
          },
          visible,
          side,
          edge,
          offset,
          padding,
        });
        set("max-height", `${maxHeight}px`);
        translate = {
          left: Math.round(left - origin.left),
          top: Math.round(top - origin.top),
        };
        set("translate", `${translate.left}px ${translate.top}px`);

        const nowVisible = isVisible(anchorRect, clips, visible, origin);
        const becameHidden = wasVisible && !nowVisible;
        wasVisible = nowVisible;
        return becameHidden;
      };

      // Checking once per frame instead of listening to scroll, resize and
      // visualViewport also covers layout shifts, and does not depend on iOS
      // sending viewport events while the keyboard moves.
      const loop = () => {
        frame = requestAnimationFrame(loop);
        if (update()) onAnchorHidden?.();
      };

      update();
      frame = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(frame);
    },
  };
}
