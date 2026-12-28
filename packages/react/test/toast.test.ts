import { closeToast, showToast } from "@tidebase-ui/react/experimental";
import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("on the server nothing is kept, and the console says why nothing shows", () => {
  vi.useFakeTimers();
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const onClose = vi.fn();
  showToast({ title: "Saved", onClose });
  expect(error.mock.calls.map(String)).toEqual([expect.stringContaining("runs on the server")]);
  // A timer would hold on to it, and keep the process alive.
  expect(vi.getTimerCount()).toBe(0);
  closeToast();
  expect(onClose).not.toHaveBeenCalled();
});
