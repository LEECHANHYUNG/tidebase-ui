import {
  Children,
  type ComponentProps,
  cloneElement,
  createElement,
  isValidElement,
  type ReactElement,
  type Ref,
  type RefCallback,
  type RefObject,
  type SyntheticEvent,
  useCallback,
  useEffect,
  useId,
} from "react";
import { PATIENCE } from "./behaviors/create-check.ts";

type Props = Record<string, unknown>;

export interface RenderOptions {
  /** Name of the component, for warnings. */
  component: string;
  /** What is drawn without `render`. */
  tag: keyof HTMLElementTagNameMap;
  /** The caller's element, from resolveRender(). */
  element: ReactElement<Props> | undefined;
  /** What `render` may draw: a selector, and the same in words. */
  allowed: { selector: string; words: string };
  /** Receives the tag that ends up on the page. */
  node: RefObject<HTMLElement | null>;
  /**
   * While true, a click does nothing: `onClick` does not run, no form is sent, no link
   * opens. Handlers of other events, such as `onMouseDown`, still run.
   */
  blocked?: boolean;
  /** Everything the component puts on its tag. */
  props: Props & { ref?: Ref<HTMLElement> | undefined };
}

/**
 * Reads the `render` prop. An element from a server component can arrive as a lazy one
 * without props to read. `Children` waits for it and hands out the real one.
 */
export function resolveRender(render: ReactElement | undefined) {
  if (render === undefined) return undefined;
  const [element] = Children.toArray(render);
  if (!isValidElement<Props>(element)) throw new Error("`render` takes one React element.");
  return element;
}

/**
 * Draws a component's tag, or the caller's element in its place. Classes are joined,
 * event handlers all run, and every ref is set.
 */
export function useRender(options: RenderOptions): ReactElement {
  const { component, tag, element, allowed, node, blocked, props } = options;
  const ref = useMergedRefs(node, props.ref, element?.props.ref as Ref<HTMLElement> | undefined);
  const type = element?.type;
  const className = String(props.className ?? "");

  const id = useId();

  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !type) return;
    const check = () => {
      const problem = findProblem(node.current, id, className, allowed);
      if (problem) console.error(`<${component} render>: ${problem}`);
    };
    if (node.current || findMarked(id)) return check();
    // It may draw nothing yet.
    const timer = setTimeout(check, PATIENCE);
    return () => clearTimeout(timer);
  }, [type, component, allowed, className, node, id]);

  const merged = {
    ...(element ? mergeProps(props, element.props) : props),
    ...(blocked && {
      onClickCapture: block,
      onAuxClickCapture: block,
      onMouseDownCapture: keepFocus,
    }),
    ref,
  };
  if (!element) return createElement(tag, merged as ComponentProps<typeof tag>);
  return cloneElement(
    element,
    process.env.NODE_ENV === "production" ? merged : { ...merged, [MARK]: id },
  );
}

/**
 * Enter, Space, and Enter in a text field of the form all arrive as a click, so this one
 * place is enough. It runs on the way down, before the handlers of the tag itself.
 */
function block(event: SyntheticEvent) {
  event.preventDefault();
  event.stopPropagation();
}

/** Safari takes focus away from a button that is pressed with the mouse. */
function keepFocus(event: SyntheticEvent) {
  event.preventDefault();
}

/** Shows that an element passed on props it does not know. Only there in development. */
const MARK = "data-tide-render";

const findMarked = (id: string) => document.querySelector(`[${MARK}="${CSS.escape(id)}"]`);

function findProblem(
  node: unknown,
  id: string,
  className: string,
  allowed: RenderOptions["allowed"],
) {
  if (!(node instanceof Element)) {
    return findMarked(id)
      ? "the element does not pass on `ref`. Spread all props you get onto your tag."
      : "the element has not drawn a tag yet, or it does not pass on its props and `ref`. Spread all props you get onto your tag.";
  }
  const hasClasses = className.split(/\s+/).every((it) => !it || node.classList.contains(it));
  if (!node.hasAttribute(MARK) || !hasClasses) {
    return "the element does not pass on every prop. Spread all props you get onto your tag.";
  }
  if (!node.matches(allowed.selector)) {
    return `the element has to be ${allowed.words}, but it is <${node.localName}>.`;
  }
  return undefined;
}

/** Joins the component's props with those the caller wrote on the element. */
export function mergeProps(own: Props, element: Props): Props {
  const merged: Props = { ...element };
  for (const [name, value] of Object.entries(own)) {
    const other = element[name];
    if (value === undefined) continue;
    if (other === undefined) merged[name] = value;
    else if (name === "className" || name === "aria-describedby")
      merged[name] = `${value} ${other}`;
    else if (name === "style") merged[name] = { ...value, ...other };
    else if (typeof value === "function" && typeof other === "function" && /^on[A-Z]/.test(name)) {
      merged[name] = (...args: unknown[]) => {
        other(...args);
        value(...args);
      };
    } else merged[name] = value;
  }
  return merged;
}

type MaybeRef = Ref<HTMLElement> | undefined;

/** One ref that sets all of them. */
export function useMergedRefs(
  first: MaybeRef,
  second: MaybeRef,
  third?: MaybeRef,
): RefCallback<HTMLElement> {
  return useCallback(
    (node) => {
      const undo = [first, second, third].map((ref) => setRef(ref, node));
      return () => {
        for (const it of undo) it?.();
      };
    },
    [first, second, third],
  );
}

function setRef(ref: MaybeRef, node: HTMLElement | null): (() => void) | undefined {
  if (!ref) return undefined;
  if (typeof ref === "function") {
    const cleanup = ref(node);
    return typeof cleanup === "function" ? cleanup : () => ref(null);
  }
  ref.current = node;
  return () => {
    ref.current = null;
  };
}
