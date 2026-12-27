"use client";

import {
  createContext,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  use,
  useEffect,
  useId,
  useImperativeHandle,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { input as inputStyle } from "./check.css.ts";
import * as styles from "./checkbox.css.ts";
import { FieldContext, useFieldControl } from "./field-control.ts";
import { join } from "./join.ts";
import { useMessages } from "./messages.tsx";
import { Tick } from "./tick.tsx";
import { type CheckControlProps, useCheckControl } from "./use-check-control.ts";
import { type Keeper, useKept } from "./use-kept.ts";
import type { ErrorMessages } from "./validation.ts";
import { watchReset } from "./watch-reset.ts";

/** What a checkbox gets from the group around it. */
interface Group {
  /** Missing when the checkboxes hold it themselves. */
  value: readonly string[] | undefined;
  defaultValue: readonly string[];
  name: string | undefined;
  form: string | undefined;
  disabled: boolean;
  readOnly: boolean;
  isInvalid: boolean;
  /** Where the error of the group is, while there is one. */
  errorId: string | undefined;
  /** The checkbox is there now. Returns a way to undo it. */
  add(item: HTMLInputElement): () => void;
  /** The values that are on right now. */
  read(): string[];
  /** From `useKept`. The checkboxes themselves keep nothing. */
  keeper: Keeper;
  /** The user has turned one on or off, and these are on now. */
  changed(value: string[]): void;
}

const GroupContext = createContext<Group | undefined>(undefined);

export interface CheckboxProps extends CheckControlProps {
  /**
   * Shows that some of what it stands for is on, and not all of it. It lasts until the
   * product changes it. What a form sends depends on `checked` alone.
   * @default false
   */
  indeterminate?: boolean | undefined;
  /**
   * What the form sends while it is on. In a `<CheckboxGroup>` it is what the `value` of the
   * group calls it, and the group decides whether it is on. Without one it is not part of
   * the group.
   * @default "on"
   */
  value?: string | undefined;
}

/**
 * Takes a yes or a no, or one of several answers. `className`, `style` and `hidden` go to
 * the box around it, and every other prop to the `<input>`.
 */
export function Checkbox({ className, style, hidden, ...props }: CheckboxProps) {
  const around = use(GroupContext);
  const group = props.value === undefined ? undefined : around;
  const { ref, ...input } = useCheckControl(
    "Checkbox",
    group ? joinGroup(group, props) : props,
    group && { keep: () => false, letGo: group.keeper.letGo },
  );

  const add = group?.add;
  useLayoutEffect(() => add?.(ref.current as HTMLInputElement), [add, ref]);

  const isLost = around !== undefined && !group && props.checked === undefined;
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !isLost) return;
    console.error(
      "<Checkbox>: it has no `value`, so the <CheckboxGroup> around it does not know of it. Give it a `value`, or `checked` if it stands for all the others.",
    );
  }, [isLost]);

  const ignored = (["checked", "defaultChecked", "name"] as const).find(
    (it) => group !== undefined && props[it] !== undefined,
  );
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !ignored) return;
    console.error(
      `<Checkbox>: its \`${ignored}\` has no effect, because the <CheckboxGroup> around it decides that. Leave it out, and give it to the group.`,
    );
  }, [ignored]);

  return (
    <span className={join(styles.root, className)} style={style} hidden={hidden}>
      <input
        {...input}
        ref={ref}
        type="checkbox"
        className={inputStyle}
        data-invalid={group?.isInvalid ? "" : input["data-invalid"]}
      />
      <span className={styles.box} aria-hidden="true">
        <Tick className={styles.tick} />
        <svg className={styles.dash} viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M5 10h10" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" />
        </svg>
      </span>
    </span>
  );
}

function joinGroup(group: Group, props: CheckboxProps): CheckboxProps {
  const value = props.value as string;
  return {
    ...props,
    checked: group.value?.includes(value),
    defaultChecked: group.value ? undefined : group.defaultValue.includes(value),
    name: group.name,
    form: group.form,
    disabled: group.disabled || props.disabled,
    readOnly: group.readOnly || props.readOnly,
    // Focus goes to a checkbox and not to the group, so it has to be read there.
    "aria-describedby": join(group.errorId, props["aria-describedby"]),
    "aria-invalid": group.isInvalid || props["aria-invalid"],
    onChange(event) {
      // A product that sends the form in `onChange` can bring the old value back.
      const value = group.read();
      props.onChange?.(event);
      group.changed(value);
    },
  };
}

export interface CheckboxGroupProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange" | "role"> {
  /**
   * The values of the checkboxes that are on, when the product holds them. Change it in
   * `onValueChange`, or none can be turned on or off.
   */
  value?: readonly string[] | undefined;
  /**
   * The values of the checkboxes that are on at the start and after a reset, when they hold
   * that themselves.
   * @default []
   */
  defaultValue?: readonly string[] | undefined;
  /**
   * Runs when the user turns one on or off, with the values of all that are on now, in the
   * order in which they were turned on. Also with those that are not on the page right now,
   * which a form does not send. With `value`, it also hears of a press before React was there.
   */
  onValueChange?: ((value: string[]) => void) | undefined;
  /** What the form calls every one of them. It sends one entry for each that is on. */
  name?: string | undefined;
  /** The `id` of the form it belongs to, if it is not inside of it. */
  form?: string | undefined;
  /**
   * Takes all of them out of use. A form does not send them.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Shows the values without letting anyone change them. A form sends them.
   * @default false
   */
  readOnly?: boolean | undefined;
  /**
   * A form is only sent while it has at least one of them to send. It needs a `Field` around it.
   * @default false
   */
  required?: boolean | undefined;
  /**
   * Checks what the form is about to send, in the order of the page, and again on every change
   * while an error shows. Return what is wrong, or nothing. It needs a `Field` around it. The
   * server has to check as well.
   */
  validate?: ((value: string[]) => string | undefined) | undefined;
  /**
   * Replaces the messages of the browser, which are in the language of the browser. Only
   * `valueMissing` can come up here. It needs a `Field` around it.
   */
  errorMessages?: ErrorMessages | undefined;
  /** The checkboxes, each a `<Checkbox>` with a `value` in a `<Field>` of its own. */
  children: ReactNode;
  /** Receives the `<div>` around the checkboxes. */
  ref?: Ref<HTMLDivElement> | undefined;
}

const NONE: readonly string[] = [];

/** Checkboxes that are several answers to one question. Put it into a `<Field>`. */
export function CheckboxGroup({
  value,
  defaultValue = NONE,
  onValueChange,
  name,
  form,
  disabled = false,
  readOnly = false,
  required = false,
  validate,
  errorMessages,
  className,
  children,
  ref,
  ...props
}: CheckboxGroupProps) {
  const messages = useMessages();
  const requiredId = useId();
  const field = use(FieldContext);
  const node = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => node.current as HTMLDivElement, []);

  // The tags know what is on, also after a reset or a press before React was there. So this
  // asks them, and only has to remember those that are not on the page.
  const [items] = useState(() => new Set<HTMLInputElement>());
  const isNew = useRef(true);
  const held = useRef(value !== undefined);
  const last = useRef<readonly string[]>(value ?? defaultValue);
  const [add] = useState(() => {
    const known = new WeakSet<HTMLInputElement>();
    const remember = (item: HTMLInputElement) => {
      const others = last.current.filter((it) => it !== item.value);
      if (!item.checked) last.current = others;
      else if (others.length === last.current.length) last.current = [...others, item.value];
    };
    return (item: HTMLInputElement) => {
      items.add(item);
      // When the product holds the values, it says so itself.
      if (!isNew.current && !held.current) {
        // The same tag was only hidden by an <Activity>. The form went on sending it, so what
        // it says now counts. A new one is as the one was that went away.
        if (known.has(item)) remember(item);
        else item.checked = last.current.includes(item.value);
      }
      known.add(item);
      return () => {
        items.delete(item);
        remember(item);
      };
    };
  });
  /** What the product hears of. It may show only some of them, such as those of a search. */
  const read = () => {
    const all = inOrder(items);
    const before = value ?? last.current;
    const isOff = (it: string) => all.some((item) => item.value === it && !item.checked);
    const added = all.filter((it) => it.checked && !before.includes(it.value));
    return [...before.filter((it) => !isOff(it)), ...added.map((it) => it.value)];
  };
  const [shown, keeper] = useKept<readonly string[]>(value, read, isSameList);
  /** What the form sends, in its order. */
  const readSent = () =>
    inOrder(items)
      .filter((it) => it.checked && !it.matches(":disabled"))
      .map((it) => it.value);
  const tell = (next: string[]) => {
    last.current = next;
    onValueChange?.(next);
  };

  const [target] = useState(() => ({
    get current(): HTMLElement | null {
      const item = inOrder(items).find((it) => !it.matches(":disabled"));
      if (item) return item;
      // Only now, or a press between the checkboxes would move focus to the group.
      node.current?.setAttribute("tabindex", "-1");
      return node.current;
    },
  }));
  const link = useFieldControl({
    component: "CheckboxGroup",
    input,
    target,
    isGroup: true,
    validate:
      (required || validate) && !readOnly
        ? () => {
            // Nobody can fix it then. The browser skips a field like that too.
            if (items.size > 0 && [...items].every((it) => it.matches(":disabled"))) return;
            const now = readSent();
            if (required && now.length === 0) return errorMessages?.valueMissing || askBrowser();
            return validate?.(now);
          }
        : undefined,
    errorMessages,
    keeper,
    own: props,
  });

  // Runs after the same of every checkbox, so all of them are there.
  useLayoutEffect(() => {
    if (!isNew.current) return;
    isNew.current = false;
    if (value && [...items].some((it) => it.checked !== value.includes(it.value))) tell(read());
  });
  // An <Activity> that hides the group stops its effects, but a form can be reset meanwhile.
  // Those of this kind go on, and are only taken back when the group is gone for good.
  const start = useRef(defaultValue);
  const stopWatching = useRef<() => void>(undefined);
  useInsertionEffect(() => {
    held.current = value !== undefined;
    start.current = defaultValue;
  });
  useInsertionEffect(
    () => () => {
      stopWatching.current?.();
      stopWatching.current = undefined;
    },
    [],
  );
  useLayoutEffect(() => {
    stopWatching.current ??= watchReset(input.current as HTMLInputElement, () => {
      if (!held.current) last.current = start.current;
    });
  }, []);

  // `Field` waits for the `focus` of the tag with the label, to not say an error that is read
  // there anyway. The group itself never has focus, and that of a checkbox does not bubble.
  useEffect(() => {
    const group = node.current;
    const onFocusIn = ({ relatedTarget }: FocusEvent) => {
      if (!group?.contains(relatedTarget as Node | null)) group?.dispatchEvent(new Event("focus"));
    };
    group?.addEventListener("focusin", onFocusIn);
    return () => group?.removeEventListener("focusin", onFocusIn);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const group = node.current;
    const names = ["aria-label", "aria-labelledby", "title"];
    if (group && !names.some((it) => group.getAttribute(it)?.trim())) {
      console.error(
        "<CheckboxGroup>: it has no name for screen readers. Put it into a <Field>, or give it an `aria-label`.",
      );
    }
  }, []);

  // A group cannot have `aria-invalid`. The checkboxes do.
  const { "aria-invalid": _, ...attributes } = link;
  const isInvalid = link["data-invalid"] !== undefined;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> takes its name from a <legend> only.
    <div
      {...props}
      {...attributes}
      ref={node}
      role="group"
      className={join(styles.group, className)}
      aria-describedby={join(required && requiredId, link["aria-describedby"])}
      data-disabled={disabled ? "" : undefined}
      data-readonly={readOnly ? "" : undefined}
      data-required={required ? "" : undefined}
    >
      {/* Stands for the group in its form. Nobody sees it, and it is never sent. */}
      <input
        ref={input}
        type="checkbox"
        className={styles.unseen}
        form={form}
        disabled={disabled}
      />
      {/* No attribute says it for a group. */}
      {required && (
        <span id={requiredId} hidden>
          {messages.required}
        </span>
      )}
      <FieldContext value={undefined}>
        <GroupContext
          value={{
            value: shown,
            defaultValue,
            name,
            form,
            disabled,
            readOnly,
            isInvalid,
            errorId: field?.isInvalid ? field.errorId : undefined,
            add,
            read,
            keeper,
            changed(next) {
              // The event came from a tag that the `Field` does not know.
              field?.changed();
              tell(next);
            },
          }}
        >
          {children}
        </GroupContext>
      </FieldContext>
    </div>
  );
}

const isSameList = (one: readonly string[], other: readonly string[]) =>
  one.length === other.length && one.every((it, index) => it === other[index]);

/** In the order of the page. They can arrive in any other. */
const inOrder = (items: Set<HTMLInputElement>) =>
  [...items].sort((one, other) =>
    one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );

/** The browser has no rule for a group of checkboxes. This borrows its words for radios. */
function askBrowser(): string {
  const probe = document.createElement("input");
  probe.type = "radio";
  probe.name = "probe";
  probe.required = true;
  return probe.validationMessage;
}
