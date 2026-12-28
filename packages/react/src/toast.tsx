"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { createCheck } from "./behaviors/create-check.ts";
import { Button } from "./button.tsx";
import { IconButton } from "./icon-button.tsx";
import { useMessages } from "./messages.tsx";
import * as styles from "./toast.css.ts";
import { addView, countViews, subscribe, toastFor } from "./toast-store.ts";
import { createToastView, dismiss } from "./toast-view.ts";

export interface ToastProps {
  /**
   * What screen readers call the place where toasts show. `F6` moves focus there. Without it,
   * it is the word that `<MessagesProvider>` has for it.
   * @default "Notification"
   */
  label?: string | undefined;
  /**
   * What the button that closes a toast is called. Without it, it is the word that
   * `<MessagesProvider>` has for it.
   * @default "Close"
   */
  closeLabel?: string | undefined;
  /** Use `label`. TypeScript lets any prop with a `-` pass in JSX, unless it is listed. */
  "aria-label"?: never;
}

/** Draws what `showToast()` shows. Put one into the layout, where it stays from page to page. */
export function Toast({ label, closeLabel }: ToastProps) {
  const messages = useMessages();
  const [view] = useState(createToastView);
  const [check] = useState(() =>
    createCheck("<Toast>", () =>
      process.env.NODE_ENV !== "production" && countViews() > 1
        ? ["there is more than one on the page. Only the first one shows anything."]
        : [],
    ),
  );
  const anchor = useRef<HTMLSpanElement>(null);
  const region = useRef<HTMLElement>(null);
  const toast = useSyncExternalStore(
    subscribe,
    () => toastFor(view),
    () => undefined,
  );

  useLayoutEffect(() => {
    const removeView = addView(view);
    check.later();
    return () => {
      check.stop();
      // Also takes it off the screen when an <Activity> hides what is around.
      view.stop();
      removeView();
    };
  }, [view, check]);
  useLayoutEffect(() => {
    if (toast && region.current) view.show(toast, region.current, anchor.current);
    else view.stop();
  }, [view, toast]);

  return (
    <>
      {/* Tells which theme it belongs to. */}
      <span ref={anchor} hidden />
      {toast &&
        createPortal(
          <section
            ref={region}
            popover="manual"
            aria-label={label || messages.notification}
            tabIndex={-1}
            className={styles.region}
          >
            {/* The key keeps a press on the button of one toast from pressing that of the next. */}
            <div key={toast.id} className={styles.card}>
              <div className={styles.words}>
                <p className={styles.title}>{toast.options.title}</p>
                {toast.options.description && (
                  <p className={styles.description}>{toast.options.description}</p>
                )}
              </div>
              <div className={styles.buttons}>
                {toast.options.action && (
                  <Button size="small" variant="subtle" onClick={() => dismiss(toast, "select")}>
                    {toast.options.action.label}
                  </Button>
                )}
                <IconButton
                  label={closeLabel || messages.close}
                  variant="subtle"
                  tone="neutral"
                  onClick={() => dismiss(toast, "close-button")}
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M17.5 6.5l-11 11m0-11l11 11"
                      stroke="currentColor"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                    />
                  </svg>
                </IconButton>
              </div>
            </div>
          </section>,
          view.slot(),
        )}
    </>
  );
}
