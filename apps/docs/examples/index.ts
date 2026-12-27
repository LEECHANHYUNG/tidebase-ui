import type { ComponentType } from "react";
import ButtonDisabled from "./button/disabled";
import ButtonLink from "./button/link";
import ButtonLooks from "./button/looks";
import ButtonPending from "./button/pending";
import ButtonSave from "./button/save";
import IconButtonIcon from "./icon-button/icon";
import IconButtonLink from "./icon-button/link";
import IconButtonLooks from "./icon-button/looks";
import IconButtonOwnIcon from "./icon-button/own-icon";
import { ThemePicker } from "./theme/picker";

/** Every example in the articles, by the path of its file. /checks/examples shows them all. */
export const examples = {
  "button/looks": ButtonLooks,
  "button/pending": ButtonPending,
  "button/save": ButtonSave,
  "button/disabled": ButtonDisabled,
  "button/link": ButtonLink,
  "icon-button/looks": IconButtonLooks,
  "icon-button/link": IconButtonLink,
  "icon-button/own-icon": IconButtonOwnIcon,
  "icon-button/icon": IconButtonIcon,
  "theme/picker": ThemePicker,
} satisfies Record<string, ComponentType>;

export type ExampleName = keyof typeof examples;
