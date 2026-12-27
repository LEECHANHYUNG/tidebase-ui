/**
 * A component that brings a new word needs it in every language. Forgetting one must be a
 * type error. `pnpm typecheck` runs this file: an unused @ts-expect-error is itself an error.
 */

import { koMessages, type Messages, MessagesProvider } from "@tidebase-ui/react";

export const korean = <MessagesProvider messages={koMessages}>{null}</MessagesProvider>;

export const changed = (
  <MessagesProvider messages={{ ...koMessages, pending: "저장 중" }}>{null}</MessagesProvider>
);

// @ts-expect-error A word is missing.
export const incomplete: Messages = {};

// @ts-expect-error No component uses this word.
export const unknown: Messages = { ...koMessages, greeting: "안녕하세요" };

// @ts-expect-error There is nothing to provide.
export const empty = <MessagesProvider>{null}</MessagesProvider>;
