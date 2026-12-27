/**
 * What shows something without a text. The roles are those of a spinner that only CSS draws. Not
 * every role: a `main` that is still empty shows nothing.
 */
const DRAWN =
  'a, button, canvas, iframe, img, input, meter, object, progress, select, svg, textarea, video, [data-tide-skeleton], [role="img"], [role="meter"], [role="progressbar"], [role="status"]';

/**
 * Whether nobody has seen or heard anything on the page yet: the browser draws the first screen
 * of an app without a server. An empty tag does not count, however large it is, so what only CSS
 * draws into one without a role is missed. So is what is in a closed shadow root.
 */
export const isPageEmpty = () => !hasContent(document.body);

function hasContent(root: Element | ShadowRoot): boolean {
  if ([...root.querySelectorAll(DRAWN)].some(isDrawn)) return true;
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) if (isTextThere(texts.currentNode as Text)) return true;
  return [...root.querySelectorAll("*")].some((it) => it.shadowRoot && hasContent(it.shadowRoot));
}

/** Not a set of icons for later, and not the one pixel that counts visitors. */
function isDrawn(element: Element): boolean {
  const { width, height } = element.getBoundingClientRect();
  return width > 1 && height > 1 && getComputedStyle(element).visibility === "visible";
}

/** Also one for screen readers only. Not code, and not what is hidden: those have no place. */
function isTextThere(text: Text): boolean {
  if (!text.data.trim()) return false;
  const range = document.createRange();
  range.selectNodeContents(text);
  if (!range.getClientRects().length) return false;
  return !text.parentElement || getComputedStyle(text.parentElement).visibility === "visible";
}
