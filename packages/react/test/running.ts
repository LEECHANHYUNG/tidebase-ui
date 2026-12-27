import { vi } from "vitest";

/**
 * Counts what an open popup keeps running outside its own elements: animation
 * frames, document listeners and resize observers. Undone by vi.restoreAllMocks().
 */
export function watchRunning() {
  const frames = new Set<number>();
  const listeners = new Set<AbortSignal>();
  const observers = new Set<ResizeObserver>();
  const { requestAnimationFrame, cancelAnimationFrame } = window;
  const { observe, disconnect } = ResizeObserver.prototype;
  const { addEventListener } = document;

  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    const id = requestAnimationFrame((time) => {
      frames.delete(id);
      callback(time);
    });
    frames.add(id);
    return id;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
    frames.delete(id);
    cancelAnimationFrame(id);
  });
  vi.spyOn(ResizeObserver.prototype, "observe").mockImplementation(function (
    this: ResizeObserver,
    ...args
  ) {
    observers.add(this);
    observe.apply(this, args);
  });
  vi.spyOn(ResizeObserver.prototype, "disconnect").mockImplementation(function (
    this: ResizeObserver,
  ) {
    observers.delete(this);
    disconnect.call(this);
  });
  vi.spyOn(document, "addEventListener").mockImplementation(
    (type: string, listener: EventListenerOrEventListenerObject, options?: unknown) => {
      const signal = (options as AddEventListenerOptions | undefined)?.signal;
      if (signal) {
        listeners.add(signal);
        signal.addEventListener("abort", () => listeners.delete(signal));
      }
      addEventListener.call(document, type, listener, options as AddEventListenerOptions);
    },
  );

  return () => frames.size + listeners.size + observers.size;
}
