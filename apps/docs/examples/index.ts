import type { ComponentType } from "react";
import AmountFieldBasic from "./amount-field/basic";
import AmountFieldCurrency from "./amount-field/currency";
import AmountFieldLimits from "./amount-field/limits";
import AmountFieldStates from "./amount-field/states";
import AmountFieldValue from "./amount-field/value";
import BadgeBasic from "./badge/basic";
import BadgeIcon from "./badge/icon";
import BadgeTone from "./badge/tone";
import BannerBasic from "./banner/basic";
import BannerLater from "./banner/later";
import BannerTone from "./banner/tone";
import BehaviorsColorPicker from "./behaviors/color-picker";
import BehaviorsPopup from "./behaviors/popup";
import BottomTabsBasic from "./bottom-tabs/basic";
import ButtonBasic from "./button/basic";
import ButtonDisabled from "./button/disabled";
import ButtonLink from "./button/link";
import ButtonPending from "./button/pending";
import ButtonSave from "./button/save";
import ButtonSize from "./button/size";
import ButtonTone from "./button/tone";
import ButtonVariant from "./button/variant";
import CardBasic from "./card/basic";
import CardSize from "./card/size";
import CardTitle from "./card/title";
import CheckboxAll from "./checkbox/all";
import CheckboxBasic from "./checkbox/basic";
import CheckboxGroup from "./checkbox/group";
import CheckboxStates from "./checkbox/states";
import DialogBasic from "./dialog/basic";
import DialogDelete from "./dialog/delete";
import DialogMenu from "./dialog/menu";
import DialogOpen from "./dialog/open";
import DialogSave from "./dialog/save";
import EmptyStateBasic from "./empty-state/basic";
import EmptyStateTwoButtons from "./empty-state/two-buttons";
import FieldBasic from "./field/basic";
import FieldServerError from "./field/server-error";
import FieldValidate from "./field/validate";
import FilterChipsBasic from "./filter-chips/basic";
import FilterChipsValue from "./filter-chips/value";
import IconButtonBasic from "./icon-button/basic";
import IconButtonIcon from "./icon-button/icon";
import IconButtonLink from "./icon-button/link";
import IconButtonOwnIcon from "./icon-button/own-icon";
import IconButtonStates from "./icon-button/states";
import IconButtonTone from "./icon-button/tone";
import IconButtonVariant from "./icon-button/variant";
import ListItemAmountSign from "./list-item/amount-sign";
import ListItemBasic from "./list-item/basic";
import ListItemButton from "./list-item/button";
import ListItemCategory from "./list-item/category";
import ListItemLinks from "./list-item/links";
import MenuBasic from "./menu/basic";
import MenuChoices from "./menu/choices";
import MenuDisabled from "./menu/disabled";
import MenuEmpty from "./menu/empty";
import MenuIconButton from "./menu/icon-button";
import MenuLinks from "./menu/links";
import MenuOpen from "./menu/open";
import MenuSubmenu from "./menu/submenu";
import ProgressBarBarOnly from "./progress-bar/bar-only";
import ProgressBarBasic from "./progress-bar/basic";
import ProgressBarIndeterminate from "./progress-bar/indeterminate";
import ProgressBarOver from "./progress-bar/over";
import ProgressBarProgress from "./progress-bar/progress";
import ProgressBarValueText from "./progress-bar/value-text";
import SegmentedControlBasic from "./segmented-control/basic";
import SegmentedControlStates from "./segmented-control/states";
import SegmentedControlValue from "./segmented-control/value";
import SegmentedControlVariant from "./segmented-control/variant";
import SkeletonBasic from "./skeleton/basic";
import SkeletonLoad from "./skeleton/load";
import SwitchBasic from "./switch/basic";
import SwitchStates from "./switch/states";
import SwitchValue from "./switch/value";
import TabsActivation from "./tabs/activation";
import TabsBasic from "./tabs/basic";
import TabsDisabled from "./tabs/disabled";
import TabsKeepMounted from "./tabs/keep-mounted";
import TabsLinks from "./tabs/links";
import TabsOrientation from "./tabs/orientation";
import TabsValue from "./tabs/value";
import TextFieldBasic from "./text-field/basic";
import TextFieldIcon from "./text-field/icon";
import TextFieldStates from "./text-field/states";
import TextFieldTypes from "./text-field/types";
import TextFieldValue from "./text-field/value";
import TextareaBasic from "./textarea/basic";
import { ThemePicker } from "./theme/picker";
import ToastBasic from "./toast/basic";
import ToastUndo from "./toast/undo";

/** Every example in the articles, by the path of its file. /checks/examples shows them all. */
export const examples = {
  "button/basic": ButtonBasic,
  "button/variant": ButtonVariant,
  "button/tone": ButtonTone,
  "button/size": ButtonSize,
  "button/pending": ButtonPending,
  "button/save": ButtonSave,
  "button/disabled": ButtonDisabled,
  "button/link": ButtonLink,
  "icon-button/basic": IconButtonBasic,
  "icon-button/variant": IconButtonVariant,
  "icon-button/tone": IconButtonTone,
  "icon-button/states": IconButtonStates,
  "icon-button/link": IconButtonLink,
  "icon-button/own-icon": IconButtonOwnIcon,
  "icon-button/icon": IconButtonIcon,
  "field/basic": FieldBasic,
  "field/validate": FieldValidate,
  "field/server-error": FieldServerError,
  "text-field/basic": TextFieldBasic,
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
  "segmented-control/value": SegmentedControlValue,
  "segmented-control/variant": SegmentedControlVariant,
  "segmented-control/states": SegmentedControlStates,
  "filter-chips/basic": FilterChipsBasic,
  "filter-chips/value": FilterChipsValue,
  "card/basic": CardBasic,
  "card/title": CardTitle,
  "card/size": CardSize,
  "badge/basic": BadgeBasic,
  "badge/tone": BadgeTone,
  "badge/icon": BadgeIcon,
  "list-item/basic": ListItemBasic,
  "list-item/links": ListItemLinks,
  "list-item/button": ListItemButton,
  "list-item/amount-sign": ListItemAmountSign,
  "list-item/category": ListItemCategory,
  "menu/basic": MenuBasic,
  "menu/icon-button": MenuIconButton,
  "menu/submenu": MenuSubmenu,
  "menu/choices": MenuChoices,
  "menu/links": MenuLinks,
  "menu/disabled": MenuDisabled,
  "menu/empty": MenuEmpty,
  "menu/open": MenuOpen,
  "dialog/basic": DialogBasic,
  "dialog/delete": DialogDelete,
  "dialog/menu": DialogMenu,
  "dialog/save": DialogSave,
  "dialog/open": DialogOpen,
  "tabs/basic": TabsBasic,
  "tabs/value": TabsValue,
  "tabs/activation": TabsActivation,
  "tabs/orientation": TabsOrientation,
  "tabs/disabled": TabsDisabled,
  "tabs/links": TabsLinks,
  "tabs/keep-mounted": TabsKeepMounted,
  "bottom-tabs/basic": BottomTabsBasic,
  "toast/basic": ToastBasic,
  "toast/undo": ToastUndo,
  "progress-bar/basic": ProgressBarBasic,
  "progress-bar/progress": ProgressBarProgress,
  "progress-bar/indeterminate": ProgressBarIndeterminate,
  "progress-bar/value-text": ProgressBarValueText,
  "progress-bar/over": ProgressBarOver,
  "progress-bar/bar-only": ProgressBarBarOnly,
  "skeleton/basic": SkeletonBasic,
  "skeleton/load": SkeletonLoad,
  "empty-state/basic": EmptyStateBasic,
  "empty-state/two-buttons": EmptyStateTwoButtons,
  "banner/basic": BannerBasic,
  "banner/tone": BannerTone,
  "banner/later": BannerLater,
  "behaviors/color-picker": BehaviorsColorPicker,
  "behaviors/popup": BehaviorsPopup,
  "theme/picker": ThemePicker,
} satisfies Record<string, ComponentType>;

export type ExampleName = keyof typeof examples;
