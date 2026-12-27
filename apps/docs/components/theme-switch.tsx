"use client";

import { setTheme, type Theme, useTheme } from "@tidebase-ui/react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";

const choices: { theme: Theme; label: string; icon: ReactNode }[] = [
  { theme: "light", label: "밝게", icon: <Sun /> },
  { theme: "dark", label: "어둡게", icon: <Moon /> },
  { theme: "system", label: "기기 설정", icon: <Monitor /> },
];

/** Quieter than the buttons of tidebase, because it is next to every article. */
export function ThemeSwitch() {
  const current = useTheme();
  return (
    <div className="ms-auto flex">
      {choices.map(({ theme, label, icon }) => (
        <button
          key={theme}
          type="button"
          className="flex size-7 cursor-pointer items-center justify-center rounded-md text-fd-muted-foreground hover:text-fd-foreground focus-visible:outline-2 focus-visible:outline-fd-ring aria-pressed:bg-fd-accent aria-pressed:text-fd-foreground [&_svg]:size-4"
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
