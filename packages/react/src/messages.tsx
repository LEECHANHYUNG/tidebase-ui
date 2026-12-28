"use client";

import { createContext, type ReactNode, useContext } from "react";

/**
 * Every built-in word. They are plain strings, because a server component has to be able to
 * hand them to the browser. Name a word by what it says, so that components can share it.
 */
export interface Messages {
  /** What screen readers say while an action is running. */
  pending: string;
  /** What the label of a field says when it cannot stay empty. */
  required: string;
  /** What shows after an amount in won. */
  won: string;
  /** What screen readers call a button that only closes something, such as a dialog. */
  close: string;
}

const MessagesContext = createContext<Messages>({
  pending: "In progress",
  required: "Required",
  won: "₩",
  close: "Close",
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
