/** Joins class names or ids, and leaves out what is missing. */
export const join = (...parts: (string | false | undefined)[]) =>
  parts.filter(Boolean).join(" ") || undefined;
