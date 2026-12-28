/** Why a toast went away. */
export type ToastCloseReason =
  /** Its time was over. */
  | "timeout"
  /** The user pressed its button. */
  | "select"
  /** The user pressed the button that closes it. */
  | "close-button"
  /** Another one came. */
  | "replaced"
  /** `closeToast()` was called. */
  | "program"
  /** There was no `<Toast />` on the page for 10 seconds. */
  | "unmount";

export interface ToastAction {
  /** What the button says. Screen readers say it too, right after the message. */
  label: string;
  /** Runs once, after the toast has closed. Focus is back where it was. */
  onSelect: () => void;
}

export interface ToastOptions {
  /** What happened, in a few words. */
  title: string;
  /** More about it, below the title. */
  description?: string | undefined;
  /** The one button, such as for undoing it. The toast then stays for 10 seconds instead of 5. */
  action?: ToastAction | undefined;
  /** Runs exactly once, when it has closed for whatever reason. It does not if the page itself goes away. */
  onClose?: ((details: { reason: ToastCloseReason }) => void) | undefined;
}

/** A toast from `showToast()` until it closes. It outlives the `<Toast />` that draws it. */
export interface OpenToast {
  readonly id: number;
  readonly options: ToastOptions;
  /** For how many ms it still has to be seen. */
  left: number;
  /** Whether it was on the screen before. Then it does not slide in again. */
  wasShown: boolean;
  /** When screen readers were told of it last. */
  saidAt: number | undefined;
}

const DURATION = 5000;
const DURATION_WITH_ACTION = 10_000;
/** How long a toast waits for a `<Toast />`, such as while the page loads. */
const PATIENCE = 10_000;

let current: OpenToast | undefined;
let lastId = 0;
let waiting: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
/** Every `<Toast />` on the page. Only the first one draws. */
const views: object[] = [];

function update() {
  clearTimeout(waiting);
  if (current && views.length === 0) waiting = setTimeout(giveUp, PATIENCE);
  for (const listener of listeners) listener();
}

function giveUp() {
  if (process.env.NODE_ENV !== "production") {
    console.error(
      `showToast: "${current?.options.title}" was not seen, because there is no <Toast /> on the page. Put one into the layout.`,
    );
  }
  dropToast("unmount")();
}

/**
 * Shows a short message above the tabs at the bottom of the screen. Works anywhere in the
 * browser, also outside of React. It takes the place of the one that is there. Not for errors:
 * those have to stay until they are solved.
 */
export function showToast(options: ToastOptions): void {
  if (typeof document === "undefined") {
    // Every visitor shares the memory of a server, so nothing is kept there.
    if (process.env.NODE_ENV !== "production") {
      console.error(
        `showToast: "${options.title}" is not shown, because this runs on the server. Call it in the browser, such as in an event handler or once a server action has answered.`,
      );
    }
    return;
  }
  if (process.env.NODE_ENV !== "production") {
    if (!options.title) console.error("showToast: it has no `title`, so it says nothing.");
    if (options.action && !options.action.label) {
      console.error("showToast: its button has no `label`, so nobody knows what it does.");
    }
  }
  const last = current;
  current = {
    id: ++lastId,
    options,
    left: options.action ? DURATION_WITH_ACTION : DURATION,
    wasShown: false,
    saidAt: undefined,
  };
  update();
  try {
    if (last) tell(last, "replaced");
  } catch (error) {
    // Whoever shows the next one has nothing to do with it.
    reportError(error);
  }
}

/** Closes the toast, if there is one. */
export function closeToast(): void {
  dropToast("program")();
}

/**
 * Takes the toast away, unless it is gone already. What it returns tells the product, so that
 * React can draw in between.
 */
export function dropToast(reason: ToastCloseReason, toast = current): () => void {
  if (!toast || toast !== current) return () => {};
  current = undefined;
  update();
  return () => tell(toast, reason);
}

function tell({ options }: OpenToast, reason: ToastCloseReason) {
  try {
    options.onClose?.({ reason });
  } catch (error) {
    if (reason !== "select") throw error;
    // The button still has to do what it says, and may fail as well.
    reportError(error);
  }
  if (reason === "select") options.action?.onSelect();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** What `view` has to draw. */
export const toastFor = (view: object) => (views[0] === view ? current : undefined);

/** How many there are, for a warning. */
export const countViews = () => views.length;

/** From here on toasts can be drawn there, until the function that it returns is called. */
export function addView(view: object): () => void {
  views.push(view);
  update();
  return () => {
    views.splice(views.indexOf(view), 1);
    update();
  };
}
