"use client";

import { createContext, type ReactNode, useContext } from "react";

/**
 * Every built-in word. They are plain strings, because a server component has to be able to
 * hand them to the browser. Name a word by what it says, so that components can share it.
 */
export interface Messages {
  /** The button that closes something. */
  close: string;
  /** What screen readers say before a message that something went wrong or too far. */
  important: string;
  /** What screen readers say before a message that is good to know. */
  info: string;
  /** What screen readers say while something is still on its way. */
  loading: string;
  /** What screen readers call the place where short messages show. */
  notification: string;
  /** A share of nothing: a budget of 0 that money was spent on. */
  over100: string;
  /** What screen readers say while an action is running. */
  pending: string;
  /** What the label of a field says when it cannot stay empty. */
  required: string;
  /** What screen readers say before a message that something went well. */
  success: string;
  /** What shows instead of a value that is no number. */
  unknown: string;
  /** What screen readers say before a message to be careful. */
  warning: string;
  /** What shows after an amount in won. */
  won: string;
}

const MessagesContext = createContext<Messages>({
  close: "Close",
  important: "Important",
  info: "Info",
  loading: "Loading",
  notification: "Notification",
  over100: "Over 100%",
  pending: "In progress",
  required: "Required",
  success: "Success",
  unknown: "Unknown",
  warning: "Warning",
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
