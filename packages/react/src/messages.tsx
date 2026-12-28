"use client";

import { createContext, type ReactNode, useContext } from "react";

/**
 * Every built-in word. They are plain strings, because a server component has to be able to
 * hand them to the browser. Name a word by what it says, so that components can share it.
 */
export interface Messages {
  /** The button that closes something. */
  close: string;
  /** What screen readers call the place where short messages show. */
  notification: string;
  /** What screen readers say while an action is running. */
  pending: string;
  /** What the label of a field says when it cannot stay empty. */
  required: string;
  /** What shows after an amount in won. */
  won: string;
}

const MessagesContext = createContext<Messages>({
  close: "Close",
  notification: "Notification",
  pending: "In progress",
  required: "Required",
  won: "₩",
});

export interface MessagesProviderProps {
  /** All built-in words in one language, such as `koMessages`. Without a provider they are English. */
  messages: Messages;
  /** The part of the page that uses these words, usually all of it. */
  children: ReactNode;
}

/** Replaces the built-in words of every component inside. The props of a component still win. */
export function MessagesProvider({ messages, children }: MessagesProviderProps) {
  return <MessagesContext value={messages}>{children}</MessagesContext>;
}

/** The built-in words for the place where a component is drawn. */
export const useMessages = () => useContext(MessagesContext);
