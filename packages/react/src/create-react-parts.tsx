"use client";

import {
  createContext,
  createElement,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  use,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Part, PartAttributes } from "./behaviors/index.ts";

/** What a set of assembled behaviors has to offer to become React components. */
interface Assembly<PartName extends string> {
  parts: Record<PartName, Part>;
  subscribe(listener: () => void): () => void;
}

/** Element props, minus the ones the behaviors own. */
export type PartProps<Tag extends keyof HTMLElementTagNameMap> = Omit<
  HTMLAttributes<HTMLElementTagNameMap[Tag]>,
  keyof PartAttributes | "tabIndex"
> & { ref?: Ref<HTMLElementTagNameMap[Tag]> };

/**
 * Turns assembled behaviors into React components. This is the only place that
 * knows both sides.
 *
 * `assemble` is a recipe, not an instance: it runs once per rendered Root, so
 * menus on a page, and requests on a server, never share state.
 */
export function createReactParts<PartName extends string>(
  name: string,
  assemble: (id: string) => Assembly<PartName>,
) {
  const Context = createContext<Assembly<PartName> | null>(null);

  // biome-ignore lint/correctness/noComponentHookFactories: called once per component, when its module loads.
  function Root({ children }: { children: ReactNode }) {
    const id = useId();
    const [assembly] = useState(() => assemble(id));
    return <Context value={assembly}>{children}</Context>;
  }
  Root.displayName = name;

  function part<Tag extends keyof HTMLElementTagNameMap>(partName: PartName, tag: Tag) {
    // biome-ignore lint/correctness/noComponentHookFactories: called once per part, when its module loads.
    function PartComponent({ ref, ...props }: PartProps<Tag>) {
      const assembly = use(Context);
      if (!assembly) {
        throw new Error(`The "${partName}" part of ${name} must be inside <${name}>.`);
      }
      const current = assembly.parts[partName];
      // Compared by value, so a part renders again when its own attributes change
      // and not on every notification.
      const snapshot = () => JSON.stringify(current.attributes());
      useSyncExternalStore(assembly.subscribe, snapshot, snapshot);

      const element = useRef<HTMLElementTagNameMap[Tag] | null>(null);
      // Not done in the ref: a caller's inline ref changes on every render, and
      // mounting again would close the menu.
      useLayoutEffect(
        () => (element.current ? current.mount(element.current) : undefined),
        [current],
      );
      const setElement = useCallback(
        (node: HTMLElementTagNameMap[Tag] | null) => {
          element.current = node;
          if (typeof ref === "function") return ref(node);
          if (ref) ref.current = node;
        },
        [ref],
      );

      const { tabindex, ...attributes } = current.attributes();
      return createElement(tag, {
        ...props,
        ...attributes,
        tabIndex: tabindex,
        ref: setElement,
      });
    }
    PartComponent.displayName = `${name}.${partName}`;
    return PartComponent;
  }

  return { Root, part };
}
