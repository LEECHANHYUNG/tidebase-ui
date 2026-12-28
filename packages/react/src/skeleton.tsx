"use client";

import { type HTMLAttributes, type ReactNode, type Ref, useEffect, useRef } from "react";
import { announce } from "./announce.ts";
import { join } from "./join.ts";
import { useMessages } from "./messages.tsx";
import { useMergedRefs } from "./render.ts";
import { visuallyHidden } from "./shared.css.ts";
import * as styles from "./skeleton.css.ts";
import { watchShown } from "./watch-shown.ts";

export interface SkeletonProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "aria-hidden" | "children"> {
  /**
   * What will be here. `text` is one line, as high as a line of the text around it. `box` is
   * anything else, 80px high unless `className` or `style` says otherwise. Both fill the width.
   * In a row of a flex box they have none until you set `flex` or `width`.
   * @default "text"
   */
  variant?: "text" | "box";
  /** Receives the `<span>`. */
  ref?: Ref<HTMLSpanElement> | undefined;
}

/**
 * Keeps the place of something that is still loading. Screen readers skip it. The
 * `<SkeletonGroup>` around it tells them.
 */
export function Skeleton({ variant = "text", className, ref, ...props }: SkeletonProps) {
  const node = useRef<HTMLElement>(null);
  const merged = useMergedRefs(node, ref as Ref<HTMLElement> | undefined);

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    if (node.current?.closest('[data-tide-loading], [aria-busy="true"]')) return;
    console.error(
      "<Skeleton>: screen readers skip it, and nothing around it says that something is loading. Put it into a <SkeletonGroup>.",
    );
  }, []);

  return (
    <span
      {...props}
      ref={merged}
      aria-hidden="true"
      data-tide-skeleton=""
      className={join(styles.variants[variant], className)}
    />
  );
}

export interface SkeletonGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** The shapes, each a `<Skeleton>`, and what is around them, such as a `<Card>`. */
  children: ReactNode;
  /**
   * What screen readers say. Without it they say the word that `<MessagesProvider>` has for it.
   * @default "Loading"
   */
  label?: string | undefined;
  /** Receives the `<div>`. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/**
 * A region that is loading. It tells screen readers so once it shows, and whoever comes across
 * it. Draw the content in its place once that is there.
 */
export function SkeletonGroup({ label, className, children, ...props }: SkeletonGroupProps) {
  const messages = useMessages();
  const note = useRef<HTMLSpanElement>(null);
  const text = label || messages.loading;

  useEffect(() => {
    const near = note.current as HTMLElement;
    let takeBack: (() => void) | undefined;
    const stop = watchShown(near, () => {
      takeBack = announce(text, near);
    });
    return () => {
      stop();
      takeBack?.();
    };
  }, [text]);

  return (
    <div {...props} data-tide-loading="" className={join(styles.group, className)}>
      <span ref={note} className={visuallyHidden}>
        {text}
      </span>
      {children}
    </div>
  );
}
