"use client";

import { Button, IconButton, setTheme, type Theme, useTheme } from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { Plus } from "lucide-react";
import { useState } from "react";

const choices: { theme: Theme; name: string }[] = [
  { theme: "light", name: "밝게" },
  { theme: "dark", name: "어둡게" },
  { theme: "system", name: "기기 설정" },
];

/** Picks the theme of the page. `onServer` is what the server read from the cookie. */
export function ThemePicker({ onServer }: { onServer?: Theme }) {
  const current = useTheme(onServer);
  return (
    <div className="row">
      {choices.map(({ theme, name }) => (
        <Button
          key={theme}
          size="small"
          variant={theme === current ? "bold" : "subtle"}
          aria-pressed={theme === current}
          onClick={() => setTheme(theme)}
        >
          {name}
        </Button>
      ))}
      <output aria-label="지금 테마">{current}</output>
    </div>
  );
}

export function Counter() {
  const [count, setCount] = useState(0);
  return (
    <>
      <IconButton label="더하기" onClick={() => setCount(count + 1)}>
        <Plus />
      </IconButton>
      <output aria-label="누른 횟수">{count}번</output>
    </>
  );
}

/** Wrong on purpose: the browser draws other text than the server did. */
export function Mismatch() {
  return <p>{typeof window === "undefined" ? "서버" : "브라우저"}가 그린 글자</p>;
}

/** Parts of the page with a theme of their own, each with a menu. */
export function Regions() {
  return choices.map(({ theme, name }) => (
    <section key={theme} data-theme={theme}>
      <Menu>
        <MenuTrigger className="menu">{`${name} 영역의 메뉴`}</MenuTrigger>
        <MenuContent>
          {["고치기", "복사하기", "지우기"].map((item) => (
            <MenuItem key={item} onSelect={() => {}}>
              {item}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    </section>
  ));
}
