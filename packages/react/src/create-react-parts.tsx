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
  useReducer,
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
  Forbidden<Written> & {
    /** Receives the element that is drawn. */
    ref?: Ref<HTMLElementTagNameMap[Tag]> | undefined;
  };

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

/** For a part that is more than a tag with attributes, such as one with a `render` prop. */
export interface PartDrawing<Extra> {
  /** What the part works on: a selector. On anything else it does nothing. */
  selector?: string;
  /**
   * Draws the part. It is a hook, gets every prop that belongs on the tag, and those of `Extra`.
   * `node` has to receive the tag. That can be another one later.
   */
  useDrawing(
    props: Record<string, unknown> & Extra,
    node: RefObject<HTMLElement | null>,
  ): ReactNode;
}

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
  /** The same, but drawn by the caller. `Extra` are the props that it adds. */
  part<
    Name extends keyof Behavior["parts"] & string,
    Tag extends keyof HTMLElementTagNameMap,
    Extra extends object,
  >(
    name: Name,
    tag: Tag,
    drawing: PartDrawing<Extra>,
  ): (
    props: PartProps<Tag, WrittenOf<Behavior["parts"][Name]>> &
      WithOptions<OptionsOf<Behavior["parts"][Name]>> &
      Extra,
  ) => ReactNode;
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

  /** Connects the element to the part around it, and returns what belongs on the element. */
  // biome-ignore lint/correctness/noComponentHookFactories: called once per component, when its module loads.
  function usePart(
    partName: string,
    options: unknown,
    element: RefObject<HTMLElement | null>,
    /** Changes when `element` is another one. */
    version = 0,
    selector = "*",
  ) {
    const assembly = check(use(Context), `The "${partName}" part`);
    const current = assembly.parts[partName] as Part<unknown>;
    // Compared by value, so a part renders again when its own attributes change
    // and not on every notification.
    const snapshot = () => JSON.stringify(current.attributes(options));
    useSyncExternalStore(assembly.subscribe, snapshot, snapshot);

    const optionsKey = JSON.stringify(options);
    // Not done in the ref: a caller's inline ref changes on every render, and
    // mounting again would close the menu.
    // biome-ignore lint/correctness/useExhaustiveDependencies: `options` is a new object every time, so its content decides.
    useLayoutEffect(
      () =>
        element.current?.matches(selector) ? current.mount(element.current, options) : undefined,
      [current, optionsKey, version, selector],
    );
    const { tabindex, ...attributes } = current.attributes(options);
    return { ...attributes, tabIndex: tabindex };
  }

  type Given = { ref?: Ref<HTMLElement>; options?: unknown } & Record<string, unknown>;

  function part(partName: string, tag: keyof HTMLElementTagNameMap, drawing?: PartDrawing<object>) {
    // biome-ignore lint/correctness/noComponentHookFactories: called once per part, when its module loads.
    function PartComponent({ ref, options, ...props }: Given) {
      const element = useRef<HTMLElement | null>(null);
      const attributes = usePart(partName, options, element);
      const setElement = useCallback(
        (node: HTMLElement | null) => {
          element.current = node;
          if (typeof ref === "function") return ref(node);
          if (ref) ref.current = node;
        },
        [ref],
      );
      return createElement(tag, { ...props, ...attributes, ref: setElement });
    }

    // biome-ignore lint/correctness/noComponentHookFactories: called once per part, when its module loads.
    function DrawnPart({ options, ...props }: Given) {
      const { selector, useDrawing } = drawing as PartDrawing<object>;
      const [version, changeVersion] = useReducer((it: number) => it + 1, 0);
      const [node] = useState(() => watchNode(changeVersion));
      const attributes = usePart(partName, options, node, version, selector);
      return useDrawing({ ...props, ...attributes }, node);
    }

    return Object.assign(drawing ? DrawnPart : PartComponent, {
      displayName: `${name}.${partName}`,
    });
  }

  return { Root, part, useBehavior } as ReactParts<Behavior, Options>;
}

/** A ref that says when it receives a tag, or another one, after someone has looked for it. */
function watchNode(onChange: () => void): RefObject<HTMLElement | null> {
  let current: HTMLElement | null = null;
  let last: HTMLElement | null = null;
  let wasRead = false;
  return {
    get current() {
      wasRead = true;
      return current;
    },
    set current(node) {
      current = node;
      if (!node || node === last) return;
      last = node;
      if (wasRead) onChange();
    },
  };
}
