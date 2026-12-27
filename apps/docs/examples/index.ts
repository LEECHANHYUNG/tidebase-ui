import type { ComponentType } from "react";
import AmountFieldBasic from "./amount-field/basic";
import AmountFieldCurrency from "./amount-field/currency";
import AmountFieldLimits from "./amount-field/limits";
import AmountFieldStates from "./amount-field/states";
import AmountFieldValue from "./amount-field/value";
import BadgeIcon from "./badge/icon";
import BadgeTones from "./badge/tones";
import BehaviorsColorPicker from "./behaviors/color-picker";
import ButtonDisabled from "./button/disabled";
import ButtonLink from "./button/link";
import ButtonLooks from "./button/looks";
import ButtonPending from "./button/pending";
import ButtonSave from "./button/save";
import CardBasic from "./card/basic";
import CardTitle from "./card/title";
import CheckboxAll from "./checkbox/all";
import CheckboxBasic from "./checkbox/basic";
import CheckboxGroup from "./checkbox/group";
import CheckboxStates from "./checkbox/states";
import FieldBasic from "./field/basic";
import FieldServerError from "./field/server-error";
import FieldValidate from "./field/validate";
import FilterChipsBasic from "./filter-chips/basic";
import FilterChipsValue from "./filter-chips/value";
import IconButtonIcon from "./icon-button/icon";
import IconButtonLink from "./icon-button/link";
import IconButtonLooks from "./icon-button/looks";
import IconButtonOwnIcon from "./icon-button/own-icon";
import ListItemButton from "./list-item/button";
import ListItemCategories from "./list-item/categories";
import ListItemLinks from "./list-item/links";
import SegmentedControlBasic from "./segmented-control/basic";
import SegmentedControlChips from "./segmented-control/chips";
import SegmentedControlStates from "./segmented-control/states";
import SegmentedControlValue from "./segmented-control/value";
import SwitchBasic from "./switch/basic";
import SwitchStates from "./switch/states";
import SwitchValue from "./switch/value";
import TextFieldIcon from "./text-field/icon";
import TextFieldStates from "./text-field/states";
import TextFieldTypes from "./text-field/types";
import TextFieldValue from "./text-field/value";
import TextareaBasic from "./textarea/basic";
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
  "field/basic": FieldBasic,
  "field/validate": FieldValidate,
  "field/server-error": FieldServerError,
  "text-field/types": TextFieldTypes,
  "text-field/icon": TextFieldIcon,
  "text-field/value": TextFieldValue,
  "text-field/states": TextFieldStates,
  "textarea/basic": TextareaBasic,
  "amount-field/basic": AmountFieldBasic,
  "amount-field/currency": AmountFieldCurrency,
  "amount-field/limits": AmountFieldLimits,
  "amount-field/value": AmountFieldValue,
  "amount-field/states": AmountFieldStates,
  "checkbox/basic": CheckboxBasic,
  "checkbox/group": CheckboxGroup,
  "checkbox/all": CheckboxAll,
  "checkbox/states": CheckboxStates,
  "switch/basic": SwitchBasic,
  "switch/value": SwitchValue,
  "switch/states": SwitchStates,
  "segmented-control/basic": SegmentedControlBasic,
  "segmented-control/chips": SegmentedControlChips,
  "segmented-control/value": SegmentedControlValue,
  "segmented-control/states": SegmentedControlStates,
  "filter-chips/basic": FilterChipsBasic,
  "filter-chips/value": FilterChipsValue,
  "card/basic": CardBasic,
  "card/title": CardTitle,
  "badge/tones": BadgeTones,
  "badge/icon": BadgeIcon,
  "list-item/links": ListItemLinks,
  "list-item/button": ListItemButton,
  "list-item/categories": ListItemCategories,
  "behaviors/color-picker": BehaviorsColorPicker,
  "theme/picker": ThemePicker,
} satisfies Record<string, ComponentType>;

export type ExampleName = keyof typeof examples;
