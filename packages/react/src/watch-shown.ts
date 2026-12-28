/**
 * Runs `onShow` once `element` shows, which can be now. A dialog can open right after what is in
 * it was drawn, and a closed `<details>` much later. Then `onHide` runs once it does not show
 * anymore. After that, or without an `onHide`, it is over. Returns a function that ends it early.
 *
 * Showing has nothing to do with where the user has scrolled to.
 */
export function watchShown(element: Element, onShow: () => void, onHide?: () => void): () => void {
  const root = element.getRootNode();
  let isShown = false;
  const look = () => {
    if (element.checkVisibility() === isShown) return;
    isShown = !isShown;
    if (!isShown || !onHide) stop();
    if (isShown) onShow();
    else onHide?.();
  };
  // It also hears of what gets a size because something around it shows.
  const observer = new ResizeObserver(look);
  const stop = () => {
    observer.disconnect();
    root.removeEventListener("toggle", look, true);
  };
  observer.observe(element);
  // What is in a <details> keeps its size when that closes.
  root.addEventListener("toggle", look, true);
  look();
  return stop;
}
