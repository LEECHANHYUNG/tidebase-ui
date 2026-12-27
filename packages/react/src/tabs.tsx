"use client";

import {
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  useLayoutEffect,
  useRef,
} from "react";
import { createRovingFocus, createSelection, createTabPanels } from "./behaviors/index.ts";
import { createReactParts, type PartTag, type PropsOf } from "./create-react-parts.tsx";
import { join } from "./join.ts";
import { resolveRender, useRender } from "./render.ts";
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
const Panel = tabs.part("panel", "div");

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
      <div {...props} className={join(styles.root[orientation], className)} />
    </tabs.Root>
  );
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
  useMark(scroller);
  return (
    <div
      ref={scroller}
      className={join(styles.scroller[orientation], className)}
      style={style}
      hidden={hidden}
      // Firefox would have Tab stop at whatever scrolls. The tabs inside scroll it as well.
      tabIndex={-1}
    >
      <Group {...props} className={styles.list[orientation]}>
        {children}
      </Group>
    </div>
  );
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
 * Keeps the chosen tab and the one with focus in sight, and lets the mark slide to the chosen one.
 * CSS alone puts the mark where it belongs. This only makes it start from where the last one was,
 * so nothing can be left over.
 */
function useMark(scroller: RefObject<HTMLElement | null>) {
  const behavior = tabs.useBehavior((it) => it);
  const value = tabs.useBehavior((it) => it.value());
  const last = useRef<ReturnType<typeof findMark>>(undefined);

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
    reveal(scroller.current, scroller.current.querySelector("[data-selected]"));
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
    if (!node?.firstElementChild) return;
    // The browser scrolls by itself to what gets focus, but may leave a part of it outside. A
    // tab that is pressed must not move, or the press would end on another one.
    const showFocused = () => reveal(node, node.querySelector("[role=tab]:focus-visible"));
    const observer = new ResizeObserver(() => {
      reveal(node, node.querySelector("[data-selected]"));
      showFocused();
    });
    observer.observe(node);
    observer.observe(node.firstElementChild);
    node.addEventListener("focusin", showFocused);
    return () => {
      observer.disconnect();
      node.removeEventListener("focusin", showFocused);
    };
  }, [scroller]);
}

type Written = Exclude<keyof PartTag<TabAttribute>, "ref">;
type TabAttribute = keyof ReturnType<Behavior["parts"]["item"]["attributes"]>;
type Behavior = Parameters<Parameters<typeof tabs.useBehavior>[0]>[0];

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
   * pass on every prop and end up as `<a href>`. An arrow key that chooses the tab opens it too.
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
  const { ref: node, ...own } = tabs.usePart("item", {
    value,
    disabled,
    tag: link ? "a" : "button",
  });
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
      ref: ref as Ref<HTMLElement> | undefined,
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

export interface TabsPanelProps extends PropsOf<typeof Panel> {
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
export function TabsPanel({ value, keepMounted = false, className, ...props }: TabsPanelProps) {
  const isChosen = tabs.useBehavior((it) => it.value() === value);
  if (!isChosen && !keepMounted) return null;
  return <Panel {...props} options={{ value }} className={join(styles.panel, className)} />;
}
