import { drawnParent } from "./drawn.ts";
import { isRightToLeft } from "./elements.ts";

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PositionOptions {
  /**
   * Preferred side. The other side is used when the popup only fits there. `inline-start` and
   * `inline-end` follow the reading direction. Where neither of those has enough room, as on
   * a phone, the popup goes below the anchor, or above it.
   * @default "bottom"
   */
  side?: "top" | "bottom" | "inline-start" | "inline-end";
  /**
   * Which edge of the anchor the popup lines up with. Next to the anchor, `start` is the top.
   * @default "start"
   */
  align?: "start" | "end";
  /**
   * Gap between the anchor and the popup, in px. A margin of the popup adds to it.
   * @default 4
   */
  offset?: number;
  /**
   * Moves the popup along the edge that it lines up with, in px, away from that edge. Left
   * out when the popup had to go to another kind of side.
   * @default 0
   */
  alignOffset?: number;
  /**
   * Gap kept between the popup and the edge of the visible area, in px.
   * @default 8
   */
  padding?: number;
  /** Called when the anchor is scrolled out of sight. */
  onAnchorHidden?: () => void;
}

export interface Position {
  /**
   * Places the popup and keeps it placed until the returned function is called. The popup
   * can have a margin and sizes of its own, as long as it fits on the screen with them.
   */
  start(anchor: HTMLElement, popup: HTMLElement): () => void;
}

type Side = "top" | "bottom" | "left" | "right";

interface PlacementInput {
  anchor: Rect;
  popup: { width: number; height: number };
  /** The area the user can see, without the on-screen keyboard. */
  visible: Rect;
  /** Physical side, after reading direction is resolved. */
  side: Side;
  /** The same for the edge that a popup above or below lines up with. */
  edge: "left" | "right";
  /** What a popup on the left or right lines up with. */
  align?: "start" | "end";
  offset: number;
  alignOffset?: number;
  padding: number;
  /** The margin of the popup. */
  margin?: Record<Side, number>;
}

const NO_MARGIN = { top: 0, bottom: 0, left: 0, right: 0 };

const OPPOSITE = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;

/** Below this height a scrolling popup is unusable, so it covers its anchor instead. */
const MIN_HEIGHT = 96;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/** How much is left for the popup on every side of the anchor. */
function measureRoom({ anchor, visible, offset, padding, margin = NO_MARGIN }: PlacementInput) {
  const gap = offset + padding;
  return {
    top: anchor.top - visible.top - gap - margin.bottom,
    bottom: visible.top + visible.height - (anchor.top + anchor.height) - gap - margin.top,
    left: anchor.left - visible.left - gap - margin.right,
    right: visible.left + visible.width - (anchor.left + anchor.width) - gap - margin.left,
  };
}

/** The side the popup goes to, and how high it can be there. */
export function chooseSide(input: PlacementInput): { side: Side; maxHeight: number } {
  const { popup, visible, padding } = input;
  const room = measureRoom(input);
  const full = visible.height - padding * 2;
  let { side } = input;
  if (side === "left" || side === "right") {
    for (const it of [side, OPPOSITE[side]]) {
      if (popup.width <= room[it]) return { side: it, maxHeight: full };
    }
    side = "bottom";
  }
  const other = OPPOSITE[side];
  if (popup.height > room[side] && room[side] < room[other]) side = other;
  return { side, maxHeight: clamp(room[side], Math.min(MIN_HEIGHT, full), full) };
}

/** Where the popup goes on the side that was chosen, with the size that it has there. */
export function placeOn(side: Side, input: PlacementInput): { left: number; top: number } {
  const { anchor, popup, visible, edge, align, offset, padding, margin = NO_MARGIN } = input;
  const isBeside = side === "left" || side === "right";
  const wantedBeside = input.side === "left" || input.side === "right";
  const shift = isBeside === wantedBeside ? (input.alignOffset ?? 0) : 0;
  const right = anchor.left + anchor.width;
  const bottom = anchor.top + anchor.height;
  let left: number;
  let top: number;
  if (isBeside) {
    left =
      side === "left"
        ? anchor.left - offset - margin.right - popup.width
        : right + offset + margin.left;
    top =
      align === "end"
        ? bottom - shift - margin.bottom - popup.height
        : anchor.top + shift + margin.top;
  } else {
    top =
      side === "top"
        ? anchor.top - offset - margin.bottom - popup.height
        : bottom + offset + margin.top;
    left =
      edge === "right"
        ? right - shift - margin.right - popup.width
        : anchor.left + shift + margin.left;
  }
  // The screen comes first, also before a margin.
  const [minLeft, minTop] = [visible.left + padding, visible.top + padding];
  return {
    left: clamp(
      left,
      minLeft,
      Math.max(minLeft, visible.left + visible.width - padding - popup.width),
    ),
    top: clamp(
      top,
      minTop,
      Math.max(minTop, visible.top + visible.height - padding - popup.height),
    ),
  };
}

export function computePlacement(input: PlacementInput): {
  left: number;
  top: number;
  maxHeight: number;
} {
  const { side, maxHeight } = chooseSide(input);
  const { width, height } = input.popup;
  const popup = { width, height: Math.min(height, maxHeight) };
  return { ...placeOn(side, { ...input, popup }), maxHeight };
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

/** What is left of the first one inside of the second one. Without a width or height: nothing. */
function intersect(a: Rect, b: Rect): Rect {
  const [left, top] = [Math.max(a.left, b.left), Math.max(a.top, b.top)];
  return {
    left,
    top,
    width: Math.min(a.left + a.width, b.left + b.width) - left,
    height: Math.min(a.top + a.height, b.top + b.height) - top,
  };
}

const isEmpty = ({ width, height }: Rect) => width <= 0 || height <= 0;

/** Effects that make an element the one that everything inside is placed in, also `fixed`. */
const HOLDS_FIXED = [
  "transform",
  "translate",
  "rotate",
  "scale",
  "perspective",
  "filter",
  "backdrop-filter",
];

function holds(style: CSSStyleDeclaration, position: string): boolean {
  if (position !== "fixed" && style.position !== "static") return true;
  const willChange = style.willChange.split(/,\s*/);
  return (
    HOLDS_FIXED.some((name) => {
      const value = style.getPropertyValue(name);
      return (value !== "" && value !== "none") || willChange.includes(name);
    }) ||
    /layout|paint|strict|content/.test(style.contain) ||
    style.contentVisibility === "auto"
  );
}

/**
 * What can scroll the element out of sight, not counting the page. An element that is
 * `absolute` or `fixed` leaves the boxes around it, up to the one that it is placed in.
 */
function clippingAncestors(element: HTMLElement): Element[] {
  const found: Element[] = [];
  let { position } = getComputedStyle(element);
  for (let it = drawnParent(element); it; it = drawnParent(it)) {
    if (it === document.body || it === document.documentElement) break;
    const style = getComputedStyle(it);
    const isBox = style.display !== "contents" && style.display !== "inline";
    const isLeft = position === "absolute" || position === "fixed";
    if (isBox && (!isLeft || holds(style, position))) {
      if (style.overflow !== "visible" || /paint|strict|content/.test(style.contain)) {
        found.push(it);
      }
      position = style.position;
    }
    // The browser draws it above everything, away from what is around it.
    if (it.matches(":popover-open, :modal")) break;
  }
  return found;
}

/** How often its CSS makes an element larger, all together. */
function zoomOf(element: Element): number {
  const { currentCSSZoom } = element as Element & { currentCSSZoom?: number };
  if (currentCSSZoom !== undefined) return currentCSSZoom;
  let zoom = 1;
  for (let it: Element | null = element; it; it = drawnParent(it)) {
    zoom *= Number.parseFloat(getComputedStyle(it).getPropertyValue("zoom")) || 1;
  }
  return zoom;
}

/**
 * How to get from the numbers of an element to those of the screen. `unit` is for its
 * getBoundingClientRect(), and `scale` for a length in its CSS. Older browsers leave CSS
 * `zoom` out of the rect, so whether it is in there has to be measured.
 */
function measureScale(element: HTMLElement, zoom: number): { unit: number; scale: number } {
  const size = element.offsetWidth;
  const shown = size ? element.getBoundingClientRect().width / size : zoom;
  const unit = Math.abs(shown - 1) < Math.abs(shown - zoom) ? zoom : 1;
  const scale = shown * unit;
  // `offsetWidth` is a whole number. What is off by no more than that is only the zoom.
  return { unit, scale: Math.abs(scale / zoom - 1) * size <= 1 ? zoom : scale || 1 };
}

function scaleRect({ left, top, width, height }: Rect, by: number): Rect {
  return { left: left * by, top: top * by, width: width * by, height: height * by };
}

const LIMITS = ["max-width", "max-height", "min-width", "min-height"] as const;
type Limit = (typeof LIMITS)[number];

const pixels = (value: string) =>
  /^-?[\d.]+px$/.test(value) ? Number.parseFloat(value) : undefined;

/**
 * Keeps the popup from growing past the screen, without taking away the sizes that its own
 * CSS asks for. Those can only be read while nothing of this is in the way.
 */
function limitSize(popup: HTMLElement) {
  const css = getComputedStyle(popup);
  /** What the product wrote into `style`, what its CSS comes down to, and what is there now. */
  const inline = {} as Record<Limit, string>;
  const wanted = {} as Record<Limit, string>;
  const written: Partial<Record<Limit, string>> = {};
  const asked: Partial<Record<Limit, string>> = {};
  let seen: string | undefined;

  const read = (name: Limit) => popup.style.getPropertyValue(name);

  function write(name: Limit, value: string) {
    if (asked[name] === value) return;
    if (value === "") popup.style.removeProperty(name);
    else popup.style.setProperty(name, value);
    asked[name] = value;
    // The browser can write it in another way.
    written[name] = read(name);
  }

  /** Reads styles only, so nothing moves and the popup stays scrolled where it is. */
  function update() {
    const now = `${popup.className} ${window.innerWidth} ${window.innerHeight}`;
    const isSame = now === seen && LIMITS.every((name) => read(name) === written[name]);
    if (isSame) return;
    seen = now;
    const before = { ...asked };
    for (const name of LIMITS) {
      // React writes there as well, whenever the product changes it.
      if (read(name) !== written[name]) inline[name] = read(name);
      write(name, inline[name]);
    }
    for (const name of LIMITS) wanted[name] = css.getPropertyValue(name);
    // Back before anything is measured: at its full height it would scroll to the top.
    for (const name of LIMITS) write(name, before[name] ?? inline[name]);
  }

  return {
    update,
    /** At most this many px, as CSS counts them. */
    set(axis: "width" | "height", limit: number) {
      const largest = wanted[`max-${axis}`];
      const least = wanted[`min-${axis}`];
      const isLength = (value: string) => /^-?[\d.]|\(/.test(value);
      const lower = (value: string) => {
        const size = pixels(value);
        return size === undefined ? `min(${value}, ${limit}px)` : `${Math.min(size, limit)}px`;
      };
      write(`max-${axis}`, isLength(largest) ? lower(largest) : `${limit}px`);
      // Anything else is `auto`, or needs no more than the content.
      write(
        `min-${axis}`,
        isLength(least) && pixels(least) !== 0 ? lower(least) : inline[`min-${axis}`],
      );
    },
    /** How high it is with that much content, if nothing but its own CSS limits it. */
    heightFor: (content: number) =>
      Math.max(
        Math.min(content, pixels(wanted["max-height"]) ?? Number.POSITIVE_INFINITY),
        pixels(wanted["min-height"]) ?? 0,
      ),
    /** Gives the popup back as it was. */
    stop() {
      for (const name of LIMITS) if (read(name) === written[name]) write(name, inline[name] ?? "");
    },
  };
}

export function createPosition(options: PositionOptions = {}): Position {
  const { side = "bottom", align = "start", offset = 4, alignOffset = 0, padding = 8 } = options;
  const { onAnchorHidden } = options;

  return {
    start(anchor, popup) {
      const rtl = isRightToLeft(anchor);
      const edge = (align === "start") === rtl ? "right" : "left";
      let physicalSide: Side = side === "top" ? "top" : "bottom";
      if (side === "inline-start" || side === "inline-end") {
        physicalSide = (side === "inline-start") === rtl ? "right" : "left";
      }
      const clips = clippingAncestors(anchor).map((element) => ({
        element,
        unit: element instanceof HTMLElement ? measureScale(element, zoomOf(element)).unit : 1,
      }));
      const css = getComputedStyle(popup);
      const limits = limitSize(popup);
      let wasVisible = false;
      let frame = 0;
      /** In px of the CSS of the popup. */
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
      set("box-sizing", "border-box");
      set("translate", "0px 0px");

      const isVisible = (rect: Rect, visible: Rect, origin: Point) => {
        const shown = clips.reduce(
          (left, { element, unit }) =>
            intersect(left, scaleRect(element.getBoundingClientRect(), unit)),
          rect,
        );
        // An anchor behind the keyboard or outside a zoomed-in view still counts as
        // visible, so opening the keyboard or zooming in never closes the popup.
        const { clientWidth, clientHeight } = document.documentElement;
        const page = { ...origin, width: clientWidth, height: clientHeight };
        return !isEmpty(intersect(shown, page)) || !isEmpty(intersect(shown, visible));
      };

      const update = () => {
        const visible = readVisibleArea();
        const { unit, scale } = measureScale(popup, zoomOf(popup));
        const anchorRect = scaleRect(
          anchor.getBoundingClientRect(),
          measureScale(anchor, zoomOf(anchor)).unit,
        );
        limits.update();
        limits.set("width", (visible.width - padding * 2) / scale);

        // Measured on the popup itself, so moving it with a CSS `transform` or a
        // transition on `translate` would be undone. Animate an element inside it.
        const corner = scaleRect(popup.getBoundingClientRect(), unit);
        const origin = fixedOrigin(corner, {
          left: translate.left * scale,
          top: translate.top * scale,
        });
        const marginOf = (it: Side) =>
          (Number.parseFloat(css.getPropertyValue(`margin-${it}`)) || 0) * scale;
        const margin = {
          top: marginOf("top"),
          bottom: marginOf("bottom"),
          left: marginOf("left"),
          right: marginOf("right"),
        };

        // Full height of the content, even while max-height cuts it.
        const content = popup.scrollHeight + popup.offsetHeight - popup.clientHeight;
        const input = {
          anchor: anchorRect,
          popup: {
            width: popup.offsetWidth * scale,
            height: limits.heightFor(content) * scale,
          },
          visible,
          side: physicalSide,
          edge,
          align,
          offset: offset * scale,
          alignOffset: alignOffset * scale,
          padding,
          margin,
        } as const;
        const chosen = chooseSide(input);
        limits.set("height", chosen.maxHeight / scale);
        const { left, top } = placeOn(chosen.side, {
          ...input,
          // As it is now. Its CSS can have made it lower than there is room for.
          popup: { width: popup.offsetWidth * scale, height: popup.offsetHeight * scale },
        });
        translate = {
          left: Math.round((left - origin.left) / scale),
          top: Math.round((top - origin.top) / scale),
        };
        set("translate", `${translate.left}px ${translate.top}px`);

        // The page starts where a fixed element without a margin does.
        const page = { left: origin.left - margin.left, top: origin.top - margin.top };
        const nowVisible = isVisible(anchorRect, visible, page);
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
      return () => {
        cancelAnimationFrame(frame);
        limits.stop();
      };
    },
  };
}
