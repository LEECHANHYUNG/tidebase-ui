import {
  type ChangeEvent,
  type InputHTMLAttributes,
  type Ref,
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { useFieldControl } from "./field-control.ts";
import { type Keeper, useKept } from "./use-kept.ts";
import type { ErrorMessages } from "./validation.ts";
import { watchReset } from "./watch-reset.ts";

/** What makes no sense for something that is only on or off. */
type LeftOut = "type" | "role" | "value" | "defaultValue" | "children";

/** The props that a checkbox and a switch share. */
export interface CheckControlProps extends Omit<InputHTMLAttributes<HTMLInputElement>, LeftOut> {
  /** Is it on? Use it when the product holds that, and change it in `onCheckedChange`. */
  checked?: boolean | undefined;
  /**
   * Is it on at the start and after a reset? Use it when the control holds that itself.
   * @default false
   */
  defaultChecked?: boolean | undefined;
  /**
   * Runs when the user turns it on or off, after `onChange`. With `checked`, it also hears
   * of a press before React was there.
   */
  onCheckedChange?: ((checked: boolean) => void) | undefined;
  /**
   * Shows the value without letting anyone change it. It can still have focus, and a form
   * sends it. Neither `required` nor `validate` is checked, because nobody could fix it.
   * @default false
   */
  readOnly?: boolean | undefined;
  /**
   * A form is only sent while it is on.
   * @default false
   */
  required?: boolean | undefined;
  /**
   * Checks it when the form is sent, and on every change while an error shows. Return what is
   * wrong, or nothing. It needs a `Field` around it. The server has to check as well.
   */
  validate?: ((checked: boolean) => string | undefined) | undefined;
  /**
   * Replaces the messages of the browser, which are in the language of the browser. Only
   * `valueMissing` can come up here. It needs a `Field` around it.
   */
  errorMessages?: ErrorMessages | undefined;
  /** What the form calls it. While it is off, the form sends nothing. */
  name?: string | undefined;
  /**
   * What the form sends while it is on.
   * @default "on"
   */
  value?: string | undefined;
  /** Receives the `<input>`. */
  ref?: Ref<HTMLInputElement> | undefined;
}

/** Everything that a checkbox and a switch have in common, for their `<input>`. */
export function useCheckControl(
  component: string,
  {
    indeterminate = false,
    onCheckedChange,
    validate,
    errorMessages,
    onChange,
    readOnly = false,
    required = false,
    ref,
    ...props
  }: CheckControlProps & { indeterminate?: boolean | undefined },
  /** For one of a group, where the group knows whether the product has answered. */
  groupKeeper?: Keeper,
) {
  const node = useRef<HTMLInputElement>(null);
  /** The same tag, also while an `<Activity>` hides it. React empties `node` for as long. */
  const known = useRef<HTMLInputElement>(null);
  // The list keeps a `ref` that stays the same from running again every time this draws.
  useImperativeHandle(ref, () => node.current as HTMLInputElement, []);
  const [checked, ownKeeper] = useKept(
    props.checked,
    () => (node.current as HTMLInputElement).checked,
  );
  const keeper = groupKeeper ?? ownKeeper;

  const isNew = useRef(true);
  useLayoutEffect(() => {
    const tag = node.current as HTMLInputElement;
    // HTML has no attribute for it, so a page of the server cannot say it.
    tag.indeterminate = indeterminate;
    if (isNew.current) {
      isNew.current = false;
      // The user can press it before React arrives. Nobody could keep a read-only one from
      // changing then, and React tells nobody about the others.
      if (readOnly) {
        tag.checked = tag.defaultChecked;
      } else if (checked !== undefined && tag.checked !== checked) {
        onCheckedChange?.(tag.checked);
        return;
      }
    }
    if (checked === undefined) return;
    tag.checked = checked;
  });

  useLayoutEffect(() => {
    const tag = node.current;
    if (!readOnly || !tag) return;
    // HTML knows no read-only checkbox. The browser has changed it by now, and takes that back
    // when nobody wants the event. React looks at it in between, and would report a change.
    const keep = (event: Event) => {
      event.preventDefault();
      if ("button" in event) tag.checked = !tag.checked;
    };
    tag.addEventListener("click", keep);
    return () => tag.removeEventListener("click", keep);
  }, [readOnly]);

  useLayoutEffect(() => {
    const tag = node.current as HTMLInputElement;
    known.current = tag;
    // React compares every press with the value that it saw last, and does not see a reset.
    // Without this it would miss a press that leads back to that value.
    const show = () => {
      const { checked } = tag;
      tag.checked = checked;
    };
    // Nobody watches while an <Activity> hides it, so there may have been a reset by now.
    show();
    return watchReset(tag, show);
  }, []);

  const link = useFieldControl({
    component,
    input: node,
    validate:
      validate && !readOnly
        ? () => validate((node.current as HTMLInputElement).checked)
        : undefined,
    errorMessages,
    keeper,
    own: props,
  });

  // A reset goes back to `defaultChecked`, and React resets a form by itself after its action.
  // React leaves the value of the first time in there, and the product would hold another
  // value than the one that shows and is sent. This kind of effect also runs while an
  // <Activity> hides the tag. One that was never on the page yet can only be found by its `id`.
  const { id } = link;
  useInsertionEffect(() => {
    const tag = known.current ?? (id && document.getElementById(id));
    if (tag && checked !== undefined) (tag as HTMLInputElement).defaultChecked = checked;
  }, [checked, id]);

  return {
    ...props,
    ...(checked !== undefined && { checked }),
    ...link,
    ref: node,
    // The browser would go on checking it, and the form could never be sent.
    required: required && !readOnly,
    "aria-required": (required && readOnly) || undefined,
    "aria-readonly": readOnly || undefined,
    "data-disabled": props.disabled ? "" : undefined,
    "data-readonly": readOnly ? "" : undefined,
    "data-required": required ? "" : undefined,
    // Without any of them React has to see that there is none: it then warns about a
    // `checked` that nobody can change.
    onChange:
      onChange || onCheckedChange || readOnly || indeterminate
        ? (event: ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
            const { currentTarget: tag } = event;
            // A product that sends the form in `onChange` can bring the old value back.
            const { checked } = tag;
            keeper.letGo();
            onChange?.(event);
            onCheckedChange?.(checked);
            // The browser ends it with every press. Here it lasts as long as the product says.
            tag.indeterminate = indeterminate;
          }
        : undefined,
  };
}
