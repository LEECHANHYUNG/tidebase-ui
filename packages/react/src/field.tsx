"use client";

import {
  type HTMLAttributes,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFormStatus } from "react-dom";
import { announce } from "./announce.ts";
import * as styles from "./field.css.ts";
import { FieldContext, type FieldLink } from "./field-control.ts";
import { join } from "./join.ts";
import { useMessages } from "./messages.tsx";

export interface FieldProps extends HTMLAttributes<HTMLDivElement> {
  /** Names the control, for everyone. Pressing it moves focus there. */
  label: NonNullable<ReactNode>;
  /** More about what to enter. Screen readers read it after the name. */
  description?: ReactNode;
  /**
   * What the server found wrong. It goes away when the user changes the value, and comes
   * back with the next answer. It never keeps the form from being sent. When the form has
   * an `onSubmit` instead of an `action`, clear it before you send.
   */
  error?: string | undefined;
  /**
   * What the label says next to the name of a control that is `required`. Without it, it is
   * the word that `<MessagesProvider>` has for it.
   * @default "Required"
   */
  requiredLabel?: string | undefined;
  /** One control, such as `<TextField />`. */
  children: ReactNode;
  /** Receives the `<div>` around everything. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/** Gives a control its label, its description and its error. */
export function Field({
  label,
  description,
  error: serverError,
  requiredLabel,
  className,
  children,
  ...props
}: FieldProps) {
  const id = useId();
  const messages = useMessages();
  const labelText = useRef<HTMLSpanElement>(null);
  const controls = useRef(0);
  const [ownId, setOwnId] = useState<string>();
  const [ownError, setError] = useState<string>();
  const { answer, shownServerError, ...server } = useServerError(serverError || undefined);
  const error = ownError ?? shownServerError;
  const isInvalid = error !== undefined;
  const controlId = `${id}-control`;
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const descriptionId = hasContent(description) ? `${id}-description` : undefined;
  const { changed, sent, isWaiting } = server;

  const connect = useCallback((id: string | undefined) => {
    controls.current++;
    if (process.env.NODE_ENV !== "production" && controls.current > 1) {
      console.error(
        "<Field>: there are several controls inside, but it can only show the error of one. Give each of them a <Field> of its own.",
      );
    }
    setOwnId(id);
    return () => {
      controls.current--;
      setOwnId(undefined);
    };
  }, []);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || controls.current > 0) return;
    const plain = labelText.current
      ?.closest("div")
      ?.querySelector("input:not([type=hidden]), select, textarea");
    if (plain) {
      console.error(
        `<Field>: the <${plain.localName}> inside is not connected to the label and the error. Use a control of tidebase, such as <TextField>.`,
      );
    }
  }, []);

  const link = useMemo<FieldLink>(
    () => ({
      controlId,
      labelId,
      descriptionId,
      errorId,
      isInvalid,
      connect,
      setError,
      changed,
      sent,
      isWaiting,
    }),
    [controlId, labelId, descriptionId, errorId, isInvalid, connect, changed, sent, isWaiting],
  );

  // An error of the browser or of `validate` moves focus to the field, where it is read, or
  // else validation.ts says it. An answer of the server moves nothing, so it has to be said.
  const isAnswer = ownError === undefined && shownServerError !== undefined;
  const target = ownId ?? controlId;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `answer` says it again when the server does.
  useEffect(() => {
    const text = labelText.current;
    if (!isAnswer || !text) return;
    // The label can be hidden while the error shows.
    const field = text.closest("div") ?? text;
    const stop = announce(`${text.textContent}: ${shownServerError}`, field);
    // The product may move focus there itself. It is read there, and once is enough.
    const control = text.ownerDocument.getElementById(target);
    control?.addEventListener("focus", stop);
    return () => {
      control?.removeEventListener("focus", stop);
      stop();
    };
  }, [isAnswer, shownServerError, answer, target]);

  return (
    <div
      {...props}
      className={join(styles.root, className)}
      data-invalid={isInvalid ? "" : undefined}
    >
      <label className={styles.label} htmlFor={target}>
        <span ref={labelText} id={labelId}>
          {label}
        </span>
        {/* Only shows next to a required control. That one says it to screen readers itself. */}
        <span className={styles.required} aria-hidden="true">
          {requiredLabel ?? messages.required}
        </span>
      </label>
      {descriptionId && (
        <div id={descriptionId} className={styles.description}>
          {description}
        </div>
      )}
      <FieldContext value={link}>{children}</FieldContext>
      {isInvalid && (
        <div className={styles.error}>
          <ErrorMark />
          <span id={errorId} className={styles.errorText}>
            {error}
          </span>
        </div>
      )}
    </div>
  );
}

const hasContent = (node: ReactNode) => node != null && node !== "" && typeof node !== "boolean";

/**
 * Decides whether the error of the server still counts. `changed` hides it. A new answer
 * brings it back, also one with the same words: nothing in the props shows that one, so
 * this watches the form being sent.
 */
function useServerError(error: string | undefined) {
  // Only knows a form with an `action`, and only from inside of the form.
  const { pending } = useFormStatus();
  /** Goes up with every answer. */
  const [answer, setAnswer] = useState(0);
  const [settled, setSettled] = useState(-1);
  const [last, setLast] = useState({ error, pending });
  if (error !== last.error || pending !== last.pending) {
    setLast({ error, pending });
    if (error !== last.error || !pending) setAnswer(answer + 1);
  }

  const isWaiting = useRef(false);
  const latest = useRef({ answer, pending });
  useLayoutEffect(() => {
    latest.current = { answer, pending };
  });
  useLayoutEffect(() => {
    if (!pending) isWaiting.current = false;
  }, [pending]);

  return {
    answer,
    shownServerError: settled === answer ? undefined : error,
    changed: useCallback(() => setSettled(latest.current.answer), []),
    sent: useCallback(() => {
      isWaiting.current = true;
      const before = latest.current.answer;
      // By then React knows whether this form has an action that is still running. If not,
      // nobody will say when the answer is there. Better an old error than a missing one.
      setTimeout(() => {
        if (latest.current.pending) return;
        isWaiting.current = false;
        if (latest.current.answer === before) setAnswer(before + 1);
      });
    }, []),
    isWaiting: useCallback(() => isWaiting.current, []),
  };
}

function ErrorMark() {
  return (
    <svg className={styles.errorMark} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 7v6m0 4v.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
    </svg>
  );
}
