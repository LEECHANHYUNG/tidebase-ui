"use client";

import type { HTMLAttributes, ReactElement, ReactNode, Ref, RefObject } from "react";
import { createPopup, type OpenChangeDetails } from "./behaviors/index.ts";
import { createReactParts, type PropsOf } from "./create-react-parts.tsx";
import * as styles from "./dialog.css.ts";
import { IconButton } from "./icon-button.tsx";
import { join } from "./join.ts";
import { useMessages } from "./messages.tsx";
import { type RenderOptions, resolveRender, useRender } from "./render.ts";

interface Options {
  role: "dialog" | "alertdialog";
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean, details: OpenChangeDetails) => void) | undefined;
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  returnFocus?: RefObject<HTMLElement | null> | undefined;
}

const dialog = createReactParts(
  "Dialog",
  (id, { role, open, defaultOpen = false, ...rest }: Options) =>
    createPopup({
      role,
      modal: true,
      ids: {
        trigger: `${id}-trigger`,
        content: `${id}-content`,
        title: `${id}-title`,
        description: `${id}-description`,
      },
      name: { from: "title" },
      open: open ?? defaultOpen,
      ...toSettings({ open, ...rest }),
    }),
  (popup, { open, ...rest }) =>
    popup.update({ ...(open !== undefined && { open }), ...toSettings({ open, ...rest }) }),
);

const toSettings = ({
  open,
  onOpenChange,
  initialFocus,
  returnFocus,
}: Omit<Options, "role" | "defaultOpen">) => ({
  controlled: open !== undefined,
  onOpenChange,
  initialFocus: initialFocus && (() => initialFocus.current),
  returnFocus: returnFocus && (() => returnFocus.current),
});

const withRender = (
  component: string,
  tag: "button" | "h2",
  allowed: RenderOptions["allowed"],
) => ({
  selector: allowed.selector,
  useDrawing: (
    { render, ...props }: Record<string, unknown> & { render?: ReactElement | undefined },
    node: RefObject<HTMLElement | null>,
  ) => useRender({ component, tag, element: resolveRender(render), allowed, node, props }),
});

const BUTTON = { selector: "button", words: "a <button>" };
const HEADING = { selector: "h1, h2, h3, h4, h5, h6", words: "a heading, such as `<h3>`" };

const Trigger = dialog.part("trigger", "button", withRender("DialogTrigger", "button", BUTTON));
const Content = dialog.part("content", "dialog");
const Title = dialog.part("title", "h2", withRender("DialogTitle", "h2", HEADING));
const Description = dialog.part("description", "div");
const Close = dialog.part("close", "button", withRender("DialogClose", "button", BUTTON));

interface DialogOwnProps {
  /**
   * `alertdialog` is for a question that has to be answered, such as whether to delete
   * something. A press outside does not close it, focus begins on the `<DialogClose>`, and it
   * needs a `<DialogDescription>`.
   * @default "dialog"
   */
  role?: "dialog" | "alertdialog" | undefined;
  /**
   * Runs after the dialog has opened or closed, with the reason: `(open, { reason })`. If the
   * product keeps `open`, it runs before that, and nothing changes until `open` does.
   */
  onOpenChange?: ((open: boolean, details: OpenChangeDetails) => void) | undefined;
  /**
   * What gets focus when it opens. Without it that is the first thing in the dialog that can
   * have focus and does more than close it. In an `alertdialog` it is the first `<DialogClose>`.
   */
  initialFocus?: RefObject<HTMLElement | null> | undefined;
  /**
   * What gets focus when it closes. Without it that is what had focus before. If that was
   * deleted, it is the menu button of the next row, or whatever opened the same thing there.
   * And if there is none, the list itself, where Enter does nothing.
   */
  returnFocus?: RefObject<HTMLElement | null> | undefined;
  /** A `<DialogContent>`, and a `<DialogTrigger>` if a button next to it opens it. */
  children: ReactNode;
}

export type DialogProps = DialogOwnProps &
  (
    | {
        /** Is it open? Use it when the product keeps that, and change it in `onOpenChange`. */
        open: boolean;
        defaultOpen?: undefined;
      }
    | {
        open?: undefined;
        /**
         * Is it open at first? From then on the component keeps it.
         * @default false
         */
        defaultOpen?: boolean | undefined;
      }
  );

/**
 * Holds one dialog. Renders no element. The `<DialogContent>` can also be there only while the
 * dialog is open.
 */
export function Dialog({ role = "dialog", children, ...options }: DialogProps) {
  return (
    // With another role it is another dialog.
    <dialog.Root key={role} options={{ role, ...options }}>
      {children}
    </dialog.Root>
  );
}

export type DialogTriggerProps = Omit<PropsOf<typeof Trigger>, "children" | "render"> &
  (
    | {
        /** What the button says. */
        children: ReactNode;
        render?: undefined;
      }
    | {
        children?: ReactNode;
        /**
         * The button to draw, such as `<Button>Add</Button>`. It has to pass on every prop and
         * end up as a `<button>`.
         */
        render: ReactElement;
      }
  );

/** The button that opens the dialog. `onClick` runs once per press. */
export const DialogTrigger: (props: DialogTriggerProps) => ReactNode = Trigger;

export interface DialogContentProps extends PropsOf<typeof Content> {
  /** What screen readers call the dialog, if it has no `<DialogTitle>`. */
  "aria-label"?: string | undefined;
  /** The `id` of an element with the name of the dialog. */
  "aria-labelledby"?: string | undefined;
  /** The title, the description, anything else, and the buttons at the end. */
  children?: ReactNode;
}

/** The surface in front of the page. It can have a width and a margin. */
export function DialogContent({ className, ...props }: DialogContentProps) {
  return (
    <Content
      {...props}
      options={{ named: Boolean(props["aria-label"] || props["aria-labelledby"]) }}
      className={join(styles.content, className)}
    />
  );
}

export interface DialogTitleProps extends Omit<PropsOf<typeof Title>, "render"> {
  /** What the dialog is about. Also names it for screen readers. */
  children?: ReactNode;
  /** The heading that fits, such as `<h3>Delete it?</h3>`. Without it, the title is an `<h2>`. */
  render?: ReactElement | undefined;
}

/** The title of the dialog, and its name. */
export function DialogTitle({ className, ...props }: DialogTitleProps) {
  return <Title {...props} className={join(styles.title, className)} />;
}

export interface DialogDescriptionProps extends PropsOf<typeof Description> {
  /** What happens next, in a sentence or two. */
  children: ReactNode;
}

/** The text below the title. Screen readers say it when the dialog opens. */
export function DialogDescription({ className, ...props }: DialogDescriptionProps) {
  return <Description {...props} className={join(styles.description, className)} />;
}

export interface DialogActionsProps extends HTMLAttributes<HTMLDivElement> {
  /** The buttons, the main one last. */
  children: ReactNode;
  /** Receives the `<div>`. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/** The place for the buttons, at the end of the dialog. */
export function DialogActions({ className, ...props }: DialogActionsProps) {
  return <div {...props} className={join(styles.actions, className)} />;
}

export type DialogCloseProps = Omit<PropsOf<typeof Close>, "children" | "render"> &
  (
    | {
        /**
         * The button to draw, such as `<Button variant="subtle">Cancel</Button>`. It has to pass
         * on every prop and end up as a `<button>`.
         */
        render: ReactElement;
        children?: ReactNode;
      }
    | {
        render?: undefined;
        /** Without `render` it shows only a cross. */
        children?: undefined;
      }
  );

/**
 * A button that closes the dialog and does nothing else. Without `render` it is a round one in
 * the corner, with the name that `<MessagesProvider>` has for it. `onClick` runs first.
 */
export function DialogClose({ render, className, ...props }: DialogCloseProps) {
  const { close } = useMessages();
  if (render) return <Close {...props} render={render} className={className} />;
  return (
    <Close
      {...props}
      render={<Cross label={props["aria-label"] ?? close} />}
      className={join(styles.close, className)}
    />
  );
}

/** Everything else comes from the part. */
const Cross = (props: { label: string }) => (
  <IconButton variant="subtle" tone="neutral" {...props}>
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="m5 5 10 10M15 5 5 15"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
    </svg>
  </IconButton>
);
