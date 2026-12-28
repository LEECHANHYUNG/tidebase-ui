import { BottomTabs, BottomTabsItem, MessagesProvider } from "@tidebase-ui/react";
import { ChartNoAxesColumn, Menu, Plus } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./screen.module.css";
import type { Texts } from "./texts";

const tabs = [
  { id: "summary", icon: <ChartNoAxesColumn /> },
  { id: "list", icon: <Menu /> },
  { id: "add", icon: <Plus /> },
] as const;

export interface ScreenProps {
  texts: Texts;
  title: string;
  /** Next to the title, such as a button. */
  end?: ReactNode;
  /** The tab of this screen. */
  current: (typeof tabs)[number]["id"];
  children: ReactNode;
}

/** What the sample screens share: the title, room for the cards, and the tabs at the bottom. */
export function Screen({ texts, title, end, current, children }: ScreenProps) {
  const screen = (
    // A product has a `<main>` around the body. Here two themes are on one page, and only one may.
    <div className={styles.screen} data-screen="" lang={texts.lang}>
      <div className={styles.body}>
        <div className={styles.header}>
          <h1 className={styles.title}>{title}</h1>
          {end}
        </div>
        {children}
      </div>
      <BottomTabs aria-label={texts.screens.label}>
        {tabs.map(({ id, icon }) => (
          <BottomTabsItem
            key={id}
            icon={icon}
            current={id === current}
            render={<a href={`#${id}`} />}
          >
            {texts.screens[id]}
          </BottomTabsItem>
        ))}
      </BottomTabs>
    </div>
  );
  if (!texts.messages) return screen;
  return <MessagesProvider messages={texts.messages}>{screen}</MessagesProvider>;
}
