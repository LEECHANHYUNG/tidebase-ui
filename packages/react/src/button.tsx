"use client";

import {
  type ButtonHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useRef,
} from "react";
import { announce } from "./announce.ts";
import * as styles from "./button.css.ts";
import { join } from "./join.ts";
import { useMessages } from "./messages.tsx";
import { resolveRender, useRender } from "./render.ts";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * How much it stands out. `bold` is for the main action, `subtle` for the others.
   * @default "bold"
   */
  variant?: "bold" | "subtle";
  /**
   * What it means. `danger` is for actions that destroy something.
   * @default "brand"
   */
  tone?: "neutral" | "brand" | "danger";
  /**
   * How high it is and how much space is inside.
   * @default "medium"
   */
  size?: "small" | "medium";
  /**
   * The action is still running. The button keeps focus and its name, but pressing it
   * does nothing, and screen readers are told. Wins over `disabled`, but not over a
   * `<fieldset disabled>` around it: there the browser itself takes the focus away.
   * @default false
   */
  pending?: boolean;
  /**
   * What screen readers say while `pending`. Without it they say the word that
   * `<MessagesProvider>` has for it.
   * @default "In progress"
   */
  pendingLabel?: string;
  /**
   * Takes the button out of use and out of the Tab order.
   * @default false
   */
  disabled?: boolean;
  /**
   * Set it to `submit` to send a form.
   * @default "button"
   */
  type?: "button" | "submit" | "reset";
  /**
   * A link to draw instead of a button, such as `<Link href="/history" />`. It has to
   * pass on every prop and end up as `<a href>`. Props for forms are left out.
   */
  render?: ReactElement;
  /** Receives the `<button>`, or the `<a>` that `render` draws. */
  ref?: Ref<HTMLButtonElement | HTMLAnchorElement> | undefined;
}

const LINK = { selector: "a[href]", words: "a link with `href`" };

/** Runs an action. With `render` it is a link that looks like a button. */
export function Button({
  variant = "bold",
  tone = "brand",
  size = "medium",
  pending = false,
  pendingLabel,
  disabled = false,
  render,
  className,
  children,
  "aria-describedby": describedBy,
  type = "button",
  name,
  value,
  form,
  formAction,
  formEncType,
  formMethod,
  formNoValidate,
  formTarget,
  ref,
  ...props
}: ButtonProps) {
  const link = resolveRender(render);
  const isDisabled = disabled && !pending;
  const node = useRef<HTMLElement>(null);
  const noteId = useId();
  const messages = useMessages();
  const note = pendingLabel ?? messages.pending;

  useEffect(() => {
    if (pending && node.current) return announce(note, node.current);
  }, [pending, note]);

  // A link has no `disabled`. This is as close as it gets: out of the Tab order, and
  // screen readers call it unavailable.
  const forTag = link
    ? {
        "aria-disabled": isDisabled || pending || props["aria-disabled"],
        tabIndex: isDisabled ? -1 : props.tabIndex,
      }
    : {
        "aria-disabled": pending || props["aria-disabled"],
        disabled: isDisabled,
        type,
        name,
        value,
        form,
        formAction,
        formEncType,
        formMethod,
        formNoValidate,
        formTarget,
      };

  return useRender({
    component: "Button",
    tag: "button",
    element: link,
    allowed: LINK,
    node,
    blocked: isDisabled || pending,
    props: {
      ...props,
      ...forTag,
      ref: ref as Ref<HTMLElement> | undefined,
      className: join(styles.root, styles.looks[variant][tone], styles.size[size], className),
      "aria-describedby": join(describedBy, pending && noteId),
      "data-disabled": isDisabled ? "" : undefined,
      "data-pending": pending ? "" : undefined,
      children: (
        <>
          <span className={styles.label}>{children ?? (link?.props.children as ReactNode)}</span>
          {pending && (
            <>
              <Spinner />
              <span id={noteId} hidden>
                {note}
              </span>
            </>
          )}
        </>
      ),
    },
  });
}

function Spinner() {
  return (
    <svg className={styles.spinner} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3a9 9 0 1 1-9 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
