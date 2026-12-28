import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { Logo } from "@/components/logo";
import { ThemeSwitch } from "@/components/theme-switch";

export const repository = "https://github.com/LEECHANHYUNG/tidebase-ui";

/** What the landing page and the articles have in common. */
export const sharedLayout = {
  nav: { title: <Logo /> },
  githubUrl: repository,
  slots: { themeSwitch: ThemeSwitch },
} satisfies BaseLayoutProps;
