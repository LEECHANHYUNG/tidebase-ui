"use client";

import {
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  useLayoutEffect,
  useRef,
} from "react";
import * as styles from "./bottom-tabs.css.ts";
import { Icon } from "./icon.tsx";
import { join } from "./join.ts";
import { resolveRender, useMergedRefs, useRender } from "./render.ts";

export interface BottomTabsProps extends HTMLAttributes<HTMLElement> {
  /** The links, each a `<BottomTabsItem>`. Three to five fit on a phone. */
  children: ReactNode;
  /** Receives the `<nav>`. */
  ref?: Ref<HTMLElement> | undefined;
}

/**
 * The links to the main screens, at the bottom of the screen. Put it last on the page. Give it
 * an `aria-label` if there is another `<nav>`.
 */
export function BottomTabs({ className, children, ref, ...props }: BottomTabsProps) {
  const nav = useRef<HTMLElement>(null);
  const setNav = useMergedRefs(nav, ref);
  // CSS cannot ask whether something shows, and the page keeps room for it only then.
  useLayoutEffect(() => {
    const node = nav.current;
    if (!node) return;
    const look = () => node.toggleAttribute(styles.HIDDEN, node.getClientRects().length === 0);
    look();
    const observer = new ResizeObserver(look);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <nav {...props} ref={setNav} className={join(styles.root, className)}>
      {/* biome-ignore lint/a11y/noRedundantRoles: Safari takes the role away from a list without marks. */}
      <ul role="list" className={styles.bar}>
        {children}
      </ul>
    </nav>
  );
}

export interface BottomTabsItemProps extends Omit<HTMLAttributes<HTMLElement>, "aria-current"> {
  /** The link, such as `<Link href="/history" />`. It has to pass on every prop and end up as `<a href>`. */
  render: ReactElement;
  /**
   * One `<svg>` above the name: an icon of Lucide, such as `<List />`, or one of the product.
   * Screen readers skip it.
   */
  icon: ReactNode;
  /**
   * Is this the screen that shows now? Screen readers say so too.
   * @default false
   */
  current?: boolean | undefined;
  /** The name of the screen. Keep it to a word or two. */
  children: ReactNode;
  /** Use `current`. TypeScript lets any prop with a `-` pass in JSX, unless it is listed. */
  "aria-current"?: never;
  /** Receives the `<a>` that `render` draws. */
  ref?: Ref<HTMLElement> | undefined;
}

const LINK = { selector: "a[href]", words: "a link with `href`" };

/**
 * One link of `<BottomTabs>`. `className`, `style` and `hidden` go to the `<li>`, and every
 * other prop to the link.
 */
export function BottomTabsItem({
  render,
  icon,
  current = false,
  className,
  style,
  hidden,
  children,
  ref,
  ...props
}: BottomTabsItemProps) {
  const node = useRef<HTMLElement>(null);
  const link = useRender({
    component: "BottomTabsItem",
    tag: "a",
    element: resolveRender(render),
    allowed: LINK,
    node,
    props: {
      ...props,
      ref,
      className: styles.link,
      "aria-current": current ? "page" : undefined,
      "data-current": current ? "" : undefined,
      children: (
        <>
          <Icon>{icon}</Icon>
          <span>{children}</span>
        </>
      ),
    },
  });
  return (
    <li className={join(styles.item, className)} style={style} hidden={hidden}>
      {link}
    </li>
  );
}
