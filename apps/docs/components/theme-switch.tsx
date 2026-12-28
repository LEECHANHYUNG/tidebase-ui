"use client";

import { setTheme, type Theme, useTheme } from "@tidebase-ui/react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";

const choices: { theme: Theme; label: string; icon: ReactNode }[] = [
  { theme: "light", label: "밝게", icon: <Sun /> },
  { theme: "dark", label: "어둡게", icon: <Moon /> },
  { theme: "system", label: "기기 설정", icon: <Monitor /> },
];

/**
 * Quieter than the buttons of tidebase, because it is next to every article. The line under the
 * one that is picked is a border: high contrast mode of Windows keeps those, and no backgrounds.
 * In the menu it is at the end of its line. The bar of the landing page has a place for it.
 */
export function ThemeSwitch() {
  const current = useTheme();
  return (
    <div className="ms-auto flex [#nd-nav_&]:ms-0">
      {choices.map(({ theme, label, icon }) => (
        <button
          key={theme}
          type="button"
          className="relative flex size-7 cursor-pointer items-center justify-center rounded-md text-fd-muted-foreground hover:text-fd-foreground focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-fd-ring aria-pressed:bg-fd-accent aria-pressed:text-fd-foreground aria-pressed:after:absolute aria-pressed:after:inset-x-1.5 aria-pressed:after:bottom-0.5 aria-pressed:after:border-b-2 aria-pressed:after:border-current [&_svg]:size-4"
          aria-label={label}
          aria-pressed={theme === current}
          onClick={() => setTheme(theme)}
        >
          {icon}
        </button>
      ))}
    </div>
  );
}
