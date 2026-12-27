type TextTag = HTMLInputElement | HTMLTextAreaElement;

/**
 * React compares what the user types with the text that it saw last, and does not see a reset.
 * It would tell nobody of the same text again. This shows it the text that is there now, and no
 * event comes of it. Only for a tag whose value the product holds: from then on the text no
 * longer follows another `defaultValue`.
 */
export function showToReact(tag: TextTag): void {
  const { value } = tag;
  tag.value = value;
}

/**
 * Runs `after` once the form of `input` has its old values back. Returns a function that
 * stops that. The event arrives before the values change, and the product can still stop it.
 */
export function watchReset(input: TextTag | HTMLSelectElement, after: () => void): () => void {
  const root = input.getRootNode();
  // The event does not leave a shadow root. A tag that is not on the page yet has another root
  // than it will have there.
  const place = "host" in root ? (root as ShadowRoot) : input.ownerDocument;
  const onReset = (event: Event) => {
    if (event.target !== input.form) return;
    setTimeout(() => {
      if (!event.defaultPrevented) after();
    });
  };
  place.addEventListener("reset", onReset, true);
  return () => place.removeEventListener("reset", onReset, true);
}
