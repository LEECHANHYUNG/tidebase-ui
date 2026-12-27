"use client";

import { ThemePicker } from "@/examples/theme/picker";

/** Fumadocs passes classes for a switch of its own, which would change the look of ours. */
export const ThemeSwitch = () => (
  <div className="ms-auto flex gap-1 p-1">
    <ThemePicker />
  </div>
);
