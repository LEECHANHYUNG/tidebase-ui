import { hasFocus } from "./elements.ts";
import { focusedElement } from "./reachable.ts";

export const isModal = (content: HTMLElement) => content.matches(":modal");

/**
 * Without moving focus into it. The browser would choose the first thing in there, and
 * whoever listens to focus would hear of that one as well.
 */
export function showModal(content: HTMLElement) {
  if (!(content instanceof HTMLDialogElement)) {
    throw new Error("createPopup: the `content` of a modal has to be a <dialog>.");
  }
  // It can still count as open after it was moved in the document.
  if (content.open) content.close();
  const wasInert = content.inert;
  // Or else the browser moves focus back there when it closes, before anyone can choose.
  focusedElement()?.blur();
  content.inert = true;
  try {
    content.showModal();
  } finally {
    content.inert = wasInert;
  }
}

export function closeModal(content: HTMLElement) {
  if ((content as HTMLDialogElement).open) (content as HTMLDialogElement).close();
}

/** Changes inline styles. The returned function brings back those that nobody has changed since. */
function override(element: HTMLElement, styles: Record<string, string>): () => void {
  const { style } = element;
  const changed = Object.entries(styles).map(([name, value]) => {
    const before = [style.getPropertyValue(name), style.getPropertyPriority(name)] as const;
    style.setProperty(name, value);
    return { name, before, written: style.getPropertyValue(name) };
  });
  return () => {
    for (const { name, before, written } of changed) {
      if (style.getPropertyValue(name) === written) style.setProperty(name, ...before);
    }
    if (element.getAttribute("style") === "") element.removeAttribute("style");
  };
}

let locks = 0;
let unlock: (() => void) | undefined;

/** Keeps the page from scrolling until everyone who asked for it is done. */
function lockScroll(): () => void {
  if (locks++ === 0) {
    const { documentElement: html, body } = document;
    const { overflowX, overflowY } = getComputedStyle(html);
    // The page scrolls by the `overflow` of <html>, and by that of <body> only while <html>
    // has none. On the wrong one, <body> would become a box that scrolls by itself, and
    // everything that is `sticky` would jump.
    const scroller = overflowX === "visible" && overflowY === "visible" ? body : html;
    const hasScrollbar = window.innerWidth > html.clientWidth;
    const undo = [
      override(scroller, { "overflow-x": "hidden", "overflow-y": "hidden" }),
      // The page would get wider without it.
      ...(hasScrollbar ? [override(html, { "scrollbar-gutter": "stable" })] : []),
    ];
    unlock = () => {
      for (const it of undo) it();
    };
  }
  return () => {
    if (--locks === 0) unlock?.();
  };
}

/** Where the part of the screen begins that the on-screen keyboard leaves free, and its height. */
const VISIBLE = ["--tide-visible-top", "--tide-visible-height"] as const;

/**
 * Tells the CSS of the dialog what can be seen of the page. `100dvh` counts what lies below
 * the keyboard. Asked in every frame, because Safari on iOS leaves out some of the events.
 */
function followVisibleArea(content: HTMLElement): () => void {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  const { style } = content;
  let seen: string | undefined;
  let frame = 0;
  const update = () => {
    frame = requestAnimationFrame(update);
    const { scale, offsetTop, height } = viewport;
    // Zoomed in, the user moves around in the dialog, so it has to stay where it is.
    const values = Math.abs(scale - 1) < 0.01 ? [offsetTop, height] : [];
    const now = values.join();
    if (now === seen) return;
    const isFirst = seen === undefined;
    seen = now;
    for (const [index, name] of VISIBLE.entries()) {
      if (values.length > 0) style.setProperty(name, `${values[index]}px`);
      else style.removeProperty(name);
    }
    // The field that has brought up the keyboard can be below it now.
    if (!isFirst && hasFocus(content) && focusedElement() !== content) {
      focusedElement()?.scrollIntoView({ block: "nearest" });
    }
  };
  update();
  return () => {
    cancelAnimationFrame(frame);
    for (const name of VISIBLE) style.removeProperty(name);
  };
}

/** What goes on while a modal covers the page. */
export function coverPage(content: HTMLElement): () => void {
  const stops = [lockScroll(), followVisibleArea(content)];
  return () => {
    for (const stop of stops) stop();
  };
}
