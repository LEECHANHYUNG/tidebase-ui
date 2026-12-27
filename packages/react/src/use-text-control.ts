import {
  type AriaAttributes,
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from "react";
import { isComposing } from "./composition.ts";
import { useFieldControl } from "./field-control.ts";
import { type Keeper, useKept } from "./use-kept.ts";
import type { ErrorMessages } from "./validation.ts";
import { showToReact, watchReset } from "./watch-reset.ts";

type Tag = HTMLInputElement | HTMLTextAreaElement;

/** The props that a field for text has on top of those of its HTML tag. */
export interface TextControlProps {
  /**
   * Runs on every change, after `onChange`, with the text alone. With a `value`, it also
   * hears of what the user typed before React was there. `onChange` does not.
   */
  onValueChange?: ((value: string) => void) | undefined;
  /**
   * Checks the text once the browser finds nothing wrong with it. Return what is wrong, or
   * nothing. It runs when the form is sent, and on every change while an error shows. It
   * needs a `Field` around it. The server has to check as well.
   */
  validate?: ((value: string) => string | undefined) | undefined;
  /**
   * Replaces the messages of the browser, which are in the language of the browser. The
   * names are those of `ValidityState`, such as `{ valueMissing: "Enter a shop." }`. It
   * needs a `Field` around it.
   */
  errorMessages?: ErrorMessages | undefined;
}

/** What this reads. Every other prop goes to the tag as it is. */
interface Props<Element> extends TextControlProps {
  id?: string | undefined;
  "aria-describedby"?: string | undefined;
  "aria-invalid"?: AriaAttributes["aria-invalid"];
  "aria-label"?: string | undefined;
  "aria-labelledby"?: string | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
  required?: boolean | undefined;
  onChange?: ((event: ChangeEvent<Element, Element>) => void) | undefined;
  onKeyDownCapture?: ((event: KeyboardEvent<Element>) => void) | undefined;
  ref?: Ref<Element> | undefined;
}

/** Everything that a field with one line and one with several have in common. */
export function useTextControl<Element extends Tag, Given extends Props<Element>>(
  component: string,
  {
    onValueChange,
    validate,
    errorMessages,
    onChange,
    onKeyDownCapture,
    ref,
    ...props
  }: Given & Props<Element>,
  /** For a component that holds the value of the product itself, and passes none on. */
  ownKeeper?: Keeper,
) {
  const node = useRef<Element>(null);
  // The list keeps a `ref` that stays the same from running again every time this draws.
  useImperativeHandle(ref, () => node.current as Element, []);
  const { value } = props as { value?: unknown };
  const [shown, valueKeeper] = useKept<unknown>(
    value ?? undefined,
    () => (node.current as Element).value,
  );
  const keeper = ownKeeper ?? valueKeeper;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only about the moment React arrives.
  useEffect(() => {
    // The user can type before React arrives. React leaves that in the field but tells nobody,
    // and would undo it the next time it draws the value of the product.
    if (value == null || !node.current) return;
    // The browser itself rewrites some values, or drops them: a date with a time, spaces
    // around an email. Nobody typed that, so this asks a copy what it makes of the value.
    const untouched = node.current.cloneNode() as Element;
    untouched.value = String(value);
    if (node.current.value !== untouched.value) onValueChange?.(node.current.value);
  }, []);
  const isHeld = value != null;
  useLayoutEffect(() => {
    const tag = node.current;
    if (isHeld && tag) return watchReset(tag, () => showToReact(tag));
  }, [isHeld]);
  const link = useFieldControl({
    component,
    input: node,
    validate: validate && (() => validate((node.current as Element).value)),
    errorMessages,
    keeper,
    own: props,
  });

  return {
    ...props,
    ...(isHeld && { value: shown as string }),
    ...link,
    ref: node,
    "data-disabled": props.disabled ? "" : undefined,
    "data-readonly": props.readOnly ? "" : undefined,
    "data-required": props.required ? "" : undefined,
    // Without either of them React has to see that there is none: it then warns about a
    // `value` that nobody can change.
    onChange:
      onChange || onValueChange
        ? (event: ChangeEvent<Element, Element>) => {
            // A product that sends the form in `onChange` can bring the old value back.
            const { value } = event.currentTarget;
            keeper.letGo();
            onChange?.(event);
            onValueChange?.(value);
          }
        : undefined,
    // On the way down, so that no `onKeyDown` hears of it, here or further up.
    onKeyDownCapture: (event: KeyboardEvent<Element>) => {
      if (event.key !== "Enter" || !isComposing(event.nativeEvent)) {
        onKeyDownCapture?.(event);
        return;
      }
      event.stopPropagation();
      // This is what sends the form. In a field with several lines it is the new line.
      if (event.currentTarget.localName === "input") event.preventDefault();
    },
  };
}
