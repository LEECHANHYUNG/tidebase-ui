"use client";

import { IconButton, setTheme, type Theme, useTheme } from "@tidebase-ui/react";
import { Monitor, Moon, Sun } from "lucide-react";

const choices: { theme: Theme; label: string; icon: React.ReactNode }[] = [
  { theme: "light", label: "밝게", icon: <Sun /> },
  { theme: "dark", label: "어둡게", icon: <Moon /> },
  { theme: "system", label: "기기 설정", icon: <Monitor /> },
];

export function ThemePicker({ onServer }: { onServer?: Theme }) {
  const current = useTheme(onServer);
  return choices.map(({ theme, label, icon }) => (
    <IconButton
      key={theme}
      label={label}
      variant={theme === current ? "bold" : "subtle"}
      aria-pressed={theme === current}
      onClick={() => setTheme(theme)}
    >
      {icon}
    </IconButton>
  ));
}
