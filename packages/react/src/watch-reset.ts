/**
 * Runs `after` once the form of `input` has its old values back. Returns a function that
 * stops that. The event arrives before the values change, and the product can still stop it.
 */
export function watchReset(input: HTMLInputElement, after: () => void): () => void {
  const { ownerDocument } = input;
  const onReset = (event: Event) => {
    if (event.target !== input.form) return;
    setTimeout(() => {
      if (!event.defaultPrevented) after();
    });
  };
  ownerDocument.addEventListener("reset", onReset, true);
  return () => ownerDocument.removeEventListener("reset", onReset, true);
}
