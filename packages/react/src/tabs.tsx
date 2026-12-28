"use client";

import {
  createContext,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useLayoutEffect,
  useRef,
} from "react";
import { createRovingFocus, createSelection, createTabPanels } from "./behaviors/index.ts";
import {
  createReactParts,
  type PartProps,
  type PartTag,
  type PropsOf,
} from "./create-react-parts.tsx";
import { join } from "./join.ts";
import { resolveRender, useMergedRefs, useRender } from "./render.ts";
import { PASSES_FOCUS_ON } from "./restore-focus.ts";
import * as styles from "./tabs.css.ts";

interface Options {
  value: string | undefined;
  defaultValue: string | undefined;
  onValueChange: ((value: string) => void) | undefined;
  orientation: "horizontal" | "vertical";
  activation: "automatic" | "manual";
}

const tabs = createReactParts(
  "Tabs",
  (id, { value, defaultValue = "", orientation, activation }: Options) => {
    const items = createRovingFocus({ itemRole: "tab", keys: orientation });
    const selection = createSelection({
      role: "tablist",
      name: { from: "element" },
      panels: createTabPanels({ ids: { item: `${id}-tab`, panel: `${id}-panel` } }),
      items,
      value: value ?? defaultValue,
      activation,
    });
    return { ...selection, items };
  },
  ({ items, update }, { value, defaultValue: _, orientation, ...settings }) => {
    items.update({ keys: orientation });
    update({ ...(value !== undefined && { value }), controlled: value !== undefined, ...settings });
  },
);
const Group = tabs.part("group", "div");
type Behavior = Parameters<Parameters<typeof tabs.useBehavior>[0]>[0];

/** Which content shows. `null` outside of `<Tabs>`. */
const Shown = createContext<string | null>(null);

interface OwnProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  /**
   * Runs once each time the user chooses another tab, with its value. With links that open an
   * address the product can leave it out, and read `value` from the address.
   */
  onValueChange?: ((value: string) => void) | undefined;
  /**
   * What an arrow key does. `automatic` shows the content of every tab that it moves to. With
   * `manual` it only moves focus, and Space or Enter shows the content. That is better when the
   * content takes a while to load.
   * @default "automatic"
   */
  activation?: "automatic" | "manual" | undefined;
  /**
   * How the tabs lie. `vertical` ones are beside their content, and the arrow keys are up and
   * down.
   * @default "horizontal"
   */
  orientation?: "horizontal" | "vertical" | undefined;
  /** One `<TabsList>`, and a `<TabsPanel>` for each tab. */
  children: ReactNode;
  /** Receives the `<div>` around all of it. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/** One of them has to be there, because one tab is always chosen. */
type Chosen =
  | {
      /**
       * The value of the chosen tab, when the product keeps it. Change it in `onValueChange`,
       * or no other tab can be chosen.
       */
      value: string;
      defaultValue?: undefined;
    }
  | {
      value?: undefined;
      /** The value of the tab that is chosen at first. From then on the component keeps it. */
      defaultValue: string;
    };

export type TabsProps = OwnProps & Chosen;

/** Tabs that show one of several contents on the same screen. */
export function Tabs({
  value,
  defaultValue,
  onValueChange,
  activation = "automatic",
  orientation = "horizontal",
  className,
  ...props
}: TabsProps) {
  return (
    <tabs.Root options={{ value, defaultValue, onValueChange, activation, orientation }}>
      <ShownContent value={value}>
        <div {...props} className={join(styles.root[orientation], className)} />
      </ShownContent>
    </tabs.Root>
  );
}

/**
 * The behavior hears of a `value` only once React has drawn it. The content cannot wait for that:
 * a transition of the product has to find out that the next one is not there yet, and an
 * `<Activity>` that is hidden never tells the behavior.
 */
function ShownContent({ value, children }: { value: string | undefined; children: ReactNode }) {
  const known = tabs.useBehavior((it) => it.value());
  return <Shown value={value ?? known}>{children}</Shown>;
}

export interface TabsListProps extends PropsOf<typeof Group> {
  /** The tabs, each a `<TabsTab>`. */
  children: ReactNode;
  /** Receives the `<div role="tablist">`. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/**
 * The row or column of tabs. Give it an `aria-label`. `className`, `style` and `hidden` go to
 * the `<div>` that scrolls when the tabs do not fit, and every other prop to the one inside.
 */
export function TabsList({ className, style, hidden, children, ...props }: TabsListProps) {
  const orientation = tabs.useBehavior(({ items }) =>
    items.keys() === "vertical" ? "vertical" : "horizontal",
  );
  const scroller = useRef<HTMLDivElement>(null);
  const pressed = usePressed(scroller);
  useMark(scroller, pressed);
  useFocusOnTab(scroller, pressed);
  return (
    <div
      ref={scroller}
      className={join(styles.scroller[orientation], className)}
      style={style}
      hidden={hidden}
      // Firefox would have Tab stop at whatever scrolls. The tabs inside scroll it as well.
      tabIndex={-1}
      {...{ [PASSES_FOCUS_ON]: "" }}
    >
      <Group {...props} className={styles.list[orientation]}>
        {children}
      </Group>
    </div>
  );
}

type Pressed = RefObject<Element | undefined>;

/**
 * What the mouse or a finger presses in there, while the browser moves focus because of that.
 * Nothing may scroll then, or the press would end on something else.
 */
function usePressed(scroller: RefObject<HTMLElement | null>) {
  const pressed = useRef<Element>(undefined);
  useLayoutEffect(() => {
    const node = scroller.current;
    const onMouseDown = ({ target }: MouseEvent) => {
      pressed.current = target as Element;
      // Focus moves right after this event. `mouseup` can be missed, when it is somewhere else.
      setTimeout(() => {
        pressed.current = undefined;
      });
    };
    node?.addEventListener("mousedown", onMouseDown, true);
    return () => node?.removeEventListener("mousedown", onMouseDown, true);
  }, [scroller]);
  return pressed;
}

/**
 * What scrolls can have focus because of its `tabIndex`: when a dialog opens that begins with it,
 * or when the place beside the tabs is pressed. It has no name and hears no key, so focus goes on
 * to a tab.
 */
function useFocusOnTab(scroller: RefObject<HTMLElement | null>, pressed: Pressed) {
  useLayoutEffect(() => {
    const node = scroller.current;
    const onFocusIn = ({ target }: FocusEvent) => {
      if (target !== node) return;
      const tab =
        // Safari does not give focus to a button that is pressed, but to what is around it.
        pressed.current?.closest<HTMLElement>("[role=tab]") ??
        node?.querySelector<HTMLElement>('[role=tab][tabindex="0"]');
      tab?.focus({ preventScroll: pressed.current !== undefined });
    };
    node?.addEventListener("focusin", onFocusIn);
    return () => node?.removeEventListener("focusin", onFocusIn);
  }, [scroller, pressed]);
}

/** Where the mark is in the row of tabs, however far that is scrolled. */
function findMark(scroller: HTMLElement | null) {
  const mark = scroller?.querySelector("[data-selected]")?.lastElementChild;
  if (!scroller || !mark) return undefined;
  const box = mark.getBoundingClientRect();
  const around = scroller.getBoundingClientRect();
  return {
    mark,
    left: box.left - around.left + scroller.scrollLeft,
    top: box.top - around.top + scroller.scrollTop,
    width: box.width,
    height: box.height,
  };
}

function isInSight(scroller: HTMLElement, tab: Element) {
  const box = tab.getBoundingClientRect();
  const around = scroller.getBoundingClientRect();
  // Places are not always whole pixels.
  return box.left >= around.left - 1 && box.right <= around.right + 1;
}

/** Is a part of the tab outside, although all of it would fit? */
function isCutOff(scroller: HTMLElement, tab: Element | null) {
  if (!tab || isInSight(scroller, tab)) return false;
  return tab.getBoundingClientRect().width <= scroller.getBoundingClientRect().width;
}

/** Scrolls only as far as it takes to see the tab, and never the page. */
function reveal(scroller: HTMLElement, tab: Element | null) {
  if (!tab) return;
  const box = tab.getBoundingClientRect();
  const around = scroller.getBoundingClientRect();
  const space = Number.parseFloat(getComputedStyle(scroller).scrollPaddingInlineStart) || 0;
  const before = box.left - space - around.left;
  const after = box.right + space - around.right;
  if (before < 0) scroller.scrollLeft += before;
  else if (after > 0) scroller.scrollLeft += Math.min(before, after);
}

/**
 * Has it moved since it was at `left`? Another size alone can only take it back to its new end.
 * Counts down from 0 when the text runs from right to left.
 */
function isMoved(scroller: HTMLElement, left: number) {
  const end = scroller.scrollWidth - scroller.clientWidth;
  const expected = Math.min(Math.abs(left), end);
  // Places are not always whole pixels.
  return Math.abs(Math.abs(scroller.scrollLeft) - expected) > 1;
}

/**
 * Keeps the chosen tab and the one with focus in sight, and lets the mark slide to the chosen one.
 * CSS alone puts the mark where it belongs. This only makes it start from where the last one was,
 * so nothing can be left over.
 */
function useMark(scroller: RefObject<HTMLElement | null>, pressed: Pressed) {
  const behavior = tabs.useBehavior((it) => it);
  const value = tabs.useBehavior((it) => it.value());
  const last = useRef<ReturnType<typeof findMark>>(undefined);
  /** Has the user scrolled away from the chosen tab, or from the one with focus? */
  const isAway = useRef(false);
  /**
   * Where the row was scrolled to when this last looked. Nothing while it is hidden: it says 0
   * then, and the browser puts it back when it shows again.
   */
  const left = useRef<number>(undefined);

  // The behavior tells of a new value before React draws it, so the old mark is still there.
  useLayoutEffect(() => {
    let known = behavior.value();
    return behavior.subscribe(() => {
      if (behavior.value() === known) return;
      known = behavior.value();
      last.current = findMark(scroller.current);
    });
  }, [behavior, scroller]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new value is what moves the mark.
  useLayoutEffect(() => {
    if (!scroller.current) return;
    isAway.current = false;
    reveal(scroller.current, scroller.current.querySelector("[data-selected]"));
    left.current = scroller.current.clientWidth ? scroller.current.scrollLeft : undefined;
    const from = last.current;
    last.current = undefined;
    const to = findMark(scroller.current);
    // Without a size it was hidden, together with everything around it.
    if (!from?.width || !to?.width) return;
    // In seconds. Nothing, if the user asked for less motion.
    const duration = 1000 * Number.parseFloat(getComputedStyle(to.mark).animationDuration);
    if (!duration) return;
    const [x, y] = [from.left - to.left, from.top - to.top];
    const [width, height] = [from.width / to.width, from.height / to.height];
    to.mark.animate(
      [
        {
          transformOrigin: "0 0",
          transform: `translate(${x}px, ${y}px) scale(${width}, ${height})`,
        },
        { transformOrigin: "0 0", transform: "none" },
      ],
      { duration, easing: "ease-out" },
    );
  }, [value, scroller]);

  // Letters that arrive late, a new tab, or a phone that is turned can push it out of sight.
  useLayoutEffect(() => {
    const node = scroller.current;
    const list = node?.firstElementChild;
    if (!node || !list) return;
    const findChosen = () => node.querySelector("[data-selected]");
    // The browser scrolls by itself to what gets focus, but may leave a part of it outside. A
    // tab that is pressed must not move, or the press would end on another one.
    const findFocused = () => node.querySelector("[role=tab]:focus-visible");
    const findKept = () => findFocused() ?? findChosen();
    const note = () => {
      isAway.current = isCutOff(node, findKept());
      left.current = node.scrollLeft;
    };
    const onFocusIn = () => {
      if (!pressed.current) reveal(node, findFocused());
      note();
    };
    // The user can scroll it in the same frame in which its size changes.
    const onScroll = () => {
      if (left.current !== undefined && isMoved(node, left.current)) note();
    };
    const observer = new ResizeObserver(() => {
      if (!node.clientWidth) {
        left.current = undefined;
        return;
      }
      onScroll();
      // A wider screen can bring the tab back. From then on it is kept in sight again.
      const kept = findKept();
      if (kept && isInSight(node, kept)) isAway.current = false;
      if (!isAway.current) {
        reveal(node, findChosen());
        reveal(node, findFocused());
      }
      left.current = node.scrollLeft;
    });
    observer.observe(node);
    observer.observe(list);
    node.addEventListener("scroll", onScroll, { passive: true });
    node.addEventListener("focusin", onFocusIn);
    return () => {
      observer.disconnect();
      node.removeEventListener("focusin", onFocusIn);
      node.removeEventListener("scroll", onScroll);
    };
  }, [scroller, pressed]);
}

type Written = Exclude<keyof PartTag<TabAttribute>, "ref">;
type TabAttribute = keyof ReturnType<Behavior["parts"]["item"]["attributes"]>;

export interface TabsTabProps
  extends Omit<HTMLAttributes<HTMLElement>, Written>,
    Partial<Record<Extract<Written, `aria-${string}` | `data-${string}`>, never>> {
  /** What `value` of `<Tabs>` calls this tab, and its `<TabsPanel>`. No two may have the same. */
  value: string;
  /**
   * Takes the tab out of use. The arrow keys still reach it, so that everyone can find out it is
   * there. A link becomes a button then, because a link cannot be out of use.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * A link, such as `<Link href="?view=year" />`, for a tab with an address of its own. It has to
   * pass on every prop and end up as `<a href>`. An arrow key that chooses the tab opens it too,
   * so have it replace the address, and keep the tabs where opening it does not draw them anew.
   */
  render?: ReactElement | undefined;
  /** What the tab says. */
  children: ReactNode;
  /** Receives the `<button>`, or the `<a>` that `render` draws. */
  ref?: Ref<HTMLButtonElement | HTMLAnchorElement> | undefined;
}

const LINK = { selector: "a[href]", words: "a link with `href`" };

/** One tab of `<TabsList>`. */
export function TabsTab({
  value,
  disabled = false,
  render,
  onClick,
  className,
  children,
  ref,
  ...props
}: TabsTabProps) {
  // "Not recommended: `aria-disabled` on a link with `href`", says ARIA in HTML.
  const link = resolveRender(disabled ? undefined : render);
  const node = useRef<HTMLElement>(null);
  const { ref: connect, ...own } = tabs.usePart("item", {
    value,
    disabled,
    tag: link ? "a" : "button",
  });
  const setTag = useMergedRefs(connect, ref as Ref<HTMLElement> | undefined);
  return useRender({
    component: "TabsTab",
    tag: "button",
    element: link,
    allowed: LINK,
    node,
    props: {
      ...props,
      ...own,
      onClick: disabled ? undefined : onClick,
      ref: setTag,
      className: join(styles.tab, className),
      children: (
        <>
          <span>{children}</span>
          <span className={styles.mark} />
        </>
      ),
    },
  });
}

type PanelAttribute = keyof ReturnType<Behavior["parts"]["panel"]["attributes"]>;

export interface TabsPanelProps extends PartProps<"div", PanelAttribute> {
  /** The value of the `<TabsTab>` that shows it. */
  value: string;
  /**
   * Keeps the content on the page while another tab is chosen, hidden from everyone. What was
   * typed stays, and a form still sends it. Without it the content starts anew each time.
   * @default false
   */
  keepMounted?: boolean | undefined;
  /** What shows while its tab is chosen. */
  children?: ReactNode;
  /** Receives the `<div>`. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/** The content of one tab. Tab goes to it if there is nothing to use at its beginning. */
export function TabsPanel({ keepMounted = false, ...props }: TabsPanelProps) {
  const shown = use(Shown);
  const isShown = shown === props.value;
  // Outside of `<Tabs>` it goes on, and the part says what is wrong.
  if (shown !== null && !isShown && !keepMounted) return null;
  return <Panel {...props} isShown={isShown} />;
}

function Panel({
  value,
  isShown,
  className,
  ref,
  ...props
}: Omit<TabsPanelProps, "keepMounted"> & { isShown: boolean }) {
  const { ref: connect, ...own } = tabs.usePart("panel", { value });
  const setTag = useMergedRefs(connect, ref as Ref<HTMLElement> | undefined);
  return (
    <div
      {...props}
      {...own}
      ref={setTag}
      hidden={!isShown}
      className={join(styles.panel, className)}
    />
  );
}
