"use client";

import {
  createContext,
  createElement,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  type RefCallback,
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
> & { tabIndex: number | undefined; ref: RefCallback<HTMLElement> };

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
   * The same for a component that draws the tag by itself, such as a link of the product. All
   * of it goes on the tag, after all other props. Call it while drawing. `ref` is a function
   * that always stays the same. It may get another tag at any time.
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
    return useSnapshot(assembly.subscribe, snapshot);
  }

  // biome-ignore lint/correctness/noComponentHookFactories: called once per component, when its module loads.
  function usePart(partName: string, options: unknown): PartTag {
    const assembly = check(use(Context), `The "${partName}" part`);
    const current = assembly.parts[partName] as Part<unknown>;
    // Compared by value, so a part renders again when its own attributes change
    // and not on every notification.
    const snapshot = () => JSON.stringify(current.attributes(options));
    useSnapshot(assembly.subscribe, snapshot);

    const [connection] = useState(createConnection);
    useLayoutEffect(() => connection.draw(current, options));
    useLayoutEffect(() => connection.stop, [connection]);
    const { tabindex, ...attributes } = current.attributes(options);
    return { ...attributes, tabIndex: tabindex, ref: connection.ref };
  }

  function part(partName: string, tag: keyof HTMLElementTagNameMap) {
    // biome-ignore lint/correctness/noComponentHookFactories: called once per part, when its module loads.
    function PartComponent({
      ref,
      options,
      ...props
    }: { ref?: Ref<HTMLElement>; options?: unknown } & Record<string, unknown>) {
      const { ref: connect, ...attributes } = usePart(partName, options);
      const setElement = useCallback(
        (node: HTMLElement | null) => {
          connect(node);
          if (typeof ref === "function") return ref(node);
          if (ref) ref.current = node;
        },
        [ref, connect],
      );
      return createElement(tag, { ...props, ...attributes, ref: setElement });
    }
    PartComponent.displayName = `${name}.${partName}`;
    return PartComponent;
  }

  return { Root, part, usePart, useBehavior } as ReactParts<Behavior, Options>;
}

/**
 * `useSyncExternalStore` that also hears of what the Root hands on as the parts come to the page.
 * React only subscribes after the browser has painted. When an `<Activity>` shows again, the parts
 * would be there for a frame as they were when it was hidden.
 */
function useSnapshot<Value>(subscribe: Assembly["subscribe"], read: () => Value): Value {
  const value = useSyncExternalStore(subscribe, read, read);
  const [, drawAgain] = useReducer((times: number) => times + 1, 0);
  const drawn = useRef({ value, read });
  useLayoutEffect(() => {
    drawn.current = { value, read };
  });
  useLayoutEffect(() => {
    const stop = subscribe(() => {
      if (!Object.is(drawn.current.value, drawn.current.read())) drawAgain();
    });
    // By then the Root has handed them on, and all of it is drawn again before the browser paints.
    queueMicrotask(stop);
    return stop;
  }, [subscribe]);
  return value;
}

/**
 * Mounts a part on its tag, and again when that is another tag or the options say something
 * else. Nothing happens when the same tag only goes and comes back, as with an inline ref of the
 * product on every render: mounting again would close a menu.
 */
function createConnection() {
  let element: HTMLElement | null = null;
  let wanted: { part: Part<unknown>; options: unknown; key: string | undefined } | undefined;
  let mounted:
    | (typeof wanted & { element: HTMLElement; unmount: ReturnType<Part["mount"]> })
    | undefined;

  function settle() {
    if (
      mounted &&
      mounted.element === element &&
      mounted.part === wanted?.part &&
      mounted.key === wanted.key
    )
      return;
    mounted?.unmount();
    mounted = undefined;
    if (!element || !wanted) return;
    mounted = { ...wanted, element, unmount: wanted.part.mount(element, wanted.options) };
  }

  return {
    ref(node: HTMLElement | null) {
      element = node;
      // A link of the product can change its tag without the part being drawn. React says first
      // that the old one is gone, so this waits for the new one.
      if (wanted) queueMicrotask(settle);
    },
    draw(part: Part<unknown>, options: unknown) {
      wanted = { part, options, key: JSON.stringify(options) };
      settle();
    },
    stop() {
      wanted = undefined;
      settle();
    },
  };
}
