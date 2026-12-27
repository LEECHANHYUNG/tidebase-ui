"use client";

import {
  createContext,
  createElement,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  type RefObject,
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
export interface Assembly {
  parts: Record<string, Part<never>>;
  subscribe(listener: () => void): () => void;
}

/** Element props, minus the ones that the part writes itself. */
export type PartProps<
  Tag extends keyof HTMLElementTagNameMap,
  Written extends keyof PartAttributes = keyof PartAttributes,
> = Omit<HTMLAttributes<HTMLElementTagNameMap[Tag]>, Written | "tabIndex"> &
  Forbidden<Written> & { ref?: Ref<HTMLElementTagNameMap[Tag]> | undefined };

/**
 * In JSX any name with a hyphen passes, also one that is not in the type, so leaving those out
 * stops nobody. A part that does not say what it writes could write anything, and then this
 * would also forbid the `aria-label` that it may need.
 */
type Forbidden<Written extends keyof PartAttributes> = keyof PartAttributes extends Written
  ? unknown
  : { [Name in Extract<Written, `${string}-${string}`>]?: never };

/** What a product can give to a component that is made of one part. */
export type PropsOf<Component extends (props: never) => ReactNode> = Omit<
  Parameters<Component>[0],
  "options"
>;

/** Asks for `options` only where there is something to say. */
// biome-ignore lint/suspicious/noConfusingVoidType: a part without options has `void` there.
type WithOptions<Options> = void extends Options ? { options?: Options } : { options: Options };

export type RootProps<Options> = WithOptions<Options> & { children: ReactNode };

type OptionsOf<It> = It extends Part<infer Options> ? Options : never;
type WrittenOf<It> = It extends { attributes(options: never): infer Attributes }
  ? keyof Attributes & keyof PartAttributes
  : never;

/** What a part puts on its tag, under the names of React. */
export type PartTag<Written extends keyof PartAttributes = keyof PartAttributes> = Pick<
  PartAttributes,
  Exclude<Written, "tabindex">
> & { tabIndex: number | undefined; ref: RefObject<HTMLElement | null> };

export interface ReactParts<Behavior extends Assembly, Options> {
  /** Holds one assembly for the parts inside. Renders no element. */
  Root(props: RootProps<Options>): ReactNode;
  /**
   * Makes a component of one part. Its `options` go to the part, so they have to survive
   * `JSON.stringify()`. Every other prop goes to the element. Call it once, outside of any
   * component.
   */
  part<Name extends keyof Behavior["parts"] & string, Tag extends keyof HTMLElementTagNameMap>(
    name: Name,
    tag: Tag,
  ): (
    props: PartProps<Tag, WrittenOf<Behavior["parts"][Name]>> &
      WithOptions<OptionsOf<Behavior["parts"][Name]>>,
  ) => ReactNode;
  /**
   * The same for a component that draws the tag by itself, such as a link of the product.
   * `ref` needs the tag, and what is left goes on it after all other props. Call it while
   * drawing. A tag of another kind needs other `options`, or nobody listens to it.
   */
  usePart<Name extends keyof Behavior["parts"] & string>(
    name: Name,
    options: OptionsOf<Behavior["parts"][Name]>,
  ): PartTag<WrittenOf<Behavior["parts"][Name]>>;
  /**
   * Reads something from the assembly around it, and draws again when that changes. `read`
   * has to return the same object as long as nothing has changed.
   */
  useBehavior<Value>(read: (behavior: Behavior) => Value): Value;
}

/**
 * Turns assembled behaviors into React components. This is the only place that
 * knows both sides.
 *
 * `assemble` is a recipe, not an instance: it runs once per rendered Root, so
 * menus on a page, and requests on a server, never share state. `update` hands on the
 * `options` of the Root each time it is drawn, before the browser paints.
 */
export function createReactParts<Behavior extends Assembly, Options = void>(
  name: string,
  assemble: (id: string, options: Options) => Behavior,
  update?: (behavior: Behavior, options: Options) => void,
): ReactParts<Behavior, Options> {
  const Context = createContext<Behavior | null>(null);

  // biome-ignore lint/correctness/noComponentHookFactories: called once per component, when its module loads.
  function Root({ children, options }: RootProps<Options>) {
    const id = useId();
    const [assembly] = useState(() => assemble(id, options as Options));
    useLayoutEffect(() => update?.(assembly, options as Options));
    return <Context value={assembly}>{children}</Context>;
  }
  Root.displayName = name;

  function check(assembly: Behavior | null, user: string): Behavior {
    if (!assembly) throw new Error(`${user} of ${name} must be inside <${name}>.`);
    return assembly;
  }

  // biome-ignore lint/correctness/noComponentHookFactories: called once per component, when its module loads.
  function useBehavior<Value>(read: (behavior: Behavior) => Value): Value {
    const assembly = check(use(Context), "What reads the behavior");
    const snapshot = () => read(assembly);
    return useSyncExternalStore(assembly.subscribe, snapshot, snapshot);
  }

  // biome-ignore lint/correctness/noComponentHookFactories: called once per component, when its module loads.
  function usePart(partName: string, options: unknown): PartTag {
    const assembly = check(use(Context), `The "${partName}" part`);
    const current = assembly.parts[partName] as Part<unknown>;
    // Compared by value, so a part renders again when its own attributes change
    // and not on every notification.
    const snapshot = () => JSON.stringify(current.attributes(options));
    useSyncExternalStore(assembly.subscribe, snapshot, snapshot);

    const element = useRef<HTMLElement | null>(null);
    const optionsKey = JSON.stringify(options);
    // Not done in the ref: a caller's inline ref changes on every render, and
    // mounting again would close the menu.
    // biome-ignore lint/correctness/useExhaustiveDependencies: `options` is a new object every time, so its content decides.
    useLayoutEffect(
      () => (element.current ? current.mount(element.current, options) : undefined),
      [current, optionsKey],
    );
    const { tabindex, ...attributes } = current.attributes(options);
    return { ...attributes, tabIndex: tabindex, ref: element };
  }

  function part(partName: string, tag: keyof HTMLElementTagNameMap) {
    // biome-ignore lint/correctness/noComponentHookFactories: called once per part, when its module loads.
    function PartComponent({
      ref,
      options,
      ...props
    }: { ref?: Ref<HTMLElement>; options?: unknown } & Record<string, unknown>) {
      const { ref: element, ...attributes } = usePart(partName, options);
      const setElement = useCallback(
        (node: HTMLElement | null) => {
          element.current = node;
          if (typeof ref === "function") return ref(node);
          if (ref) ref.current = node;
        },
        [ref, element],
      );
      return createElement(tag, { ...props, ...attributes, ref: setElement });
    }
    PartComponent.displayName = `${name}.${partName}`;
    return PartComponent;
  }

  return { Root, part, usePart, useBehavior } as ReactParts<Behavior, Options>;
}
