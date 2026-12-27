"use client";

import {
  createContext,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  use,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  createPopup,
  createRovingFocus,
  createTypeahead,
  type MenuParts,
  type OpenChangeDetails,
  type Part,
  type Popup,
  type RovingFocus,
  type SubmenuParts,
} from "./behaviors/index.ts";
import { createReactParts, type PropsOf } from "./create-react-parts.tsx";
import { join } from "./join.ts";
import * as styles from "./menu.css.ts";
import { type RenderOptions, resolveRender, useRender } from "./render.ts";
import { Tick } from "./tick.tsx";

interface Options {
  /** The menu around it, for a submenu. */
  parent?: MenuBehavior;
  open?: boolean | undefined;
  defaultOpen?: boolean;
  onOpenChange?: ((open: boolean, details: OpenChangeDetails) => void) | undefined;
  wrap: boolean;
}

interface MenuBehavior {
  popup: Popup<MenuParts> | Popup<SubmenuParts>;
  items: RovingFocus<"menuitem">;
  parts: MenuParts & { subTrigger: SubmenuParts["trigger"] };
  subscribe(listener: () => void): () => void;
}

/** For a trigger that is inside of the wrong component. */
function misplaced<Trigger extends Part<never>>(message: string): Trigger {
  const fail = () => {
    throw new Error(message);
  };
  return { attributes: fail, mount: fail } as unknown as Trigger;
}

/** The space inside of a submenu, so that its first item lies next to the one that opens it. */
const MENU_SPACE = 8;

const menu = createReactParts(
  "Menu",
  (id, { parent, open, defaultOpen = false, onOpenChange, wrap }: Options): MenuBehavior => {
    const items = createRovingFocus({ itemRole: "menuitem", wrap });
    const connections = {
      role: "menu",
      ids: { trigger: `${id}-trigger`, content: `${id}-content` },
      name: { from: "trigger" },
      items,
      typeahead: createTypeahead({
        items: items.elements,
        textOf: (item) => item.dataset.searchText ?? item.textContent ?? "",
        current: () => items.elements().find((it) => it.matches(":focus")),
        onMatch: (item) => item.focus(),
      }),
      open: open ?? defaultOpen,
      controlled: open !== undefined,
      onOpenChange,
    } as const;
    if (parent) {
      const popup = createPopup({
        ...connections,
        parent: parent.popup,
        position: { side: "inline-end", alignOffset: -MENU_SPACE },
      });
      const { trigger: subTrigger, ...parts } = popup.parts;
      const trigger = misplaced<MenuParts["trigger"]>(
        "<MenuTrigger> opens a <Menu>. Use <MenuSubTrigger> in a <MenuSub>.",
      );
      return { popup, items, parts: { ...parts, trigger, subTrigger }, subscribe: popup.subscribe };
    }
    const popup = createPopup(connections);
    const subTrigger = misplaced<SubmenuParts["trigger"]>(
      "<MenuSubTrigger> has to be inside of a <MenuSub>, next to its <MenuContent>.",
    );
    return { popup, items, parts: { ...popup.parts, subTrigger }, subscribe: popup.subscribe };
  },
  ({ popup, items }, { open, onOpenChange, wrap }) => {
    items.update({ wrap });
    popup.update({
      ...(open !== undefined && { open }),
      controlled: open !== undefined,
      onOpenChange,
    });
  },
);

/** Adds a `render` prop to a part. */
const withRender = (
  component: string,
  tag: "button" | "div",
  allowed: RenderOptions["allowed"],
) => ({
  useDrawing: (
    { render, ...props }: Record<string, unknown> & { render?: ReactElement | undefined },
    node: RefObject<HTMLElement | null>,
  ) => useRender({ component, tag, element: resolveRender(render), allowed, node, props }),
});

const BUTTON = { selector: "button", words: "a <button>" };
const LINK = { selector: "a[href]", words: "a link with `href`" };

const Trigger = menu.part("trigger", "button", {
  ...withRender("MenuTrigger", "button", BUTTON),
  // The keys and the name only work on this.
  selector: BUTTON.selector,
});
const SubTrigger = menu.part("subTrigger", "div");
const Content = menu.part("content", "div");
const Item = menu.part("item", "div", withRender("MenuItem", "div", LINK));

const WrapContext = createContext(true);

interface MenuOwnProps {
  /**
   * Runs after the menu has opened or closed, with the reason: `(open, { reason })`. If the
   * product keeps `open`, it runs before that, and nothing changes until `open` does.
   */
  onOpenChange?: ((open: boolean, details: OpenChangeDetails) => void) | undefined;
  /**
   * Do the arrow keys go from the last item to the first one, and back? This is also for the
   * menus inside.
   * @default true
   */
  wrap?: boolean | undefined;
  /** A `<MenuTrigger>` and a `<MenuContent>`. */
  children: ReactNode;
}

export type MenuProps = MenuOwnProps &
  (
    | {
        /** Is it open? Use it when the product keeps that, and change it in `onOpenChange`. */
        open: boolean;
        defaultOpen?: undefined;
      }
    | {
        open?: undefined;
        /**
         * Is it open at first? From then on the component keeps it.
         * @default false
         */
        defaultOpen?: boolean | undefined;
      }
  );

/**
 * Holds one menu. Renders no element. The `<MenuContent>` can also be there only while the menu
 * is open.
 */
export function Menu({
  open,
  defaultOpen = false,
  onOpenChange,
  wrap = true,
  children,
}: MenuProps) {
  return (
    <menu.Root options={{ open, defaultOpen, onOpenChange, wrap }}>
      <WrapContext value={wrap}>{children}</WrapContext>
    </menu.Root>
  );
}

export type MenuTriggerProps = Omit<PropsOf<typeof Trigger>, "children" | "render"> &
  (
    | {
        /** What the button says. Also names the menu for screen readers. */
        children: ReactNode;
        render?: undefined;
      }
    | {
        children?: ReactNode;
        /**
         * The button to draw, such as `<IconButton label="More"><Ellipsis /></IconButton>`. It
         * has to pass on every prop and end up as a `<button>`. Its name is also that of the menu.
         */
        render: ReactElement;
      }
  );

/**
 * The button that opens the menu. `onClick` runs once per press with a mouse, a
 * finger, Enter or Space. The arrow keys open the menu without running it.
 */
export const MenuTrigger: (props: MenuTriggerProps) => ReactNode = Trigger;

export interface MenuContentProps extends PropsOf<typeof Content> {
  /** What screen readers call the menu. Without it, it has the name of what opens it. */
  "aria-label"?: string | undefined;
  /** The `id` of an element with the name of the menu. */
  "aria-labelledby"?: string | undefined;
  /** The items. */
  children?: ReactNode;
}

/**
 * The surface that floats next to the trigger. It can have a margin and a width, a height or
 * their limits. They count as long as it fits on the screen.
 */
export function MenuContent({ className, ...props }: MenuContentProps) {
  return (
    <Content
      {...props}
      options={{ named: Boolean(props["aria-label"] || props["aria-labelledby"]) }}
      className={join(styles.content, className)}
    />
  );
}

interface ItemProps extends Omit<PropsOf<typeof Item>, "children" | "onSelect" | "render"> {
  /**
   * Takes the item out of use. The arrow keys still go there, so that everyone can find out
   * that it exists.
   * @default false
   */
  disabled?: boolean | undefined;
  /** What typing finds the item by. Without it that is its text. */
  searchText?: string | undefined;
}

type Own<Props> = Omit<Props, keyof ItemProps>;

/** Splits off what is not for the tag. */
function toItem<Props extends Omit<ItemProps, "ref">>({ searchText, className, ...props }: Props) {
  return {
    ...(props as unknown as Own<Props> & Omit<ItemProps, "searchText" | "className">),
    "data-search-text": searchText,
    className: join(styles.item, className),
  };
}

export type MenuItemProps = Omit<ItemProps, "ref"> & {
  /**
   * Does the menu close once the item is chosen?
   * @default true
   */
  closeOnSelect?: boolean | undefined;
} & (
    | {
        /** What the item says. */
        children: ReactNode;
        /** Receives the `<div>`. */
        ref?: Ref<HTMLDivElement> | undefined;
        /**
         * Runs when the item is chosen, once focus is back on the trigger, or still in the
         * text field if the menu was opened by touch while one had focus.
         */
        onSelect: () => void;
        render?: undefined;
      }
    | {
        children?: ReactNode;
        /** Receives the link. */
        ref?: Ref<HTMLAnchorElement> | undefined;
        onSelect?: (() => void) | undefined;
        /**
         * A link that the item becomes, such as `<Link href="/settings">Settings</Link>`. It has
         * to pass on every prop and end up as `<a href>`.
         */
        render: ReactElement;
      }
  );

/** One action in the menu, or a link. */
export function MenuItem({
  onSelect,
  onClick,
  disabled,
  closeOnSelect,
  render,
  children,
  ...props
}: MenuItemProps) {
  const text = children ?? (resolveRender(render)?.props.children as ReactNode);
  return (
    <Item
      {...toItem(props)}
      render={render}
      options={{ disabled, closeOnSelect }}
      onClick={(event) => {
        onClick?.(event);
        onSelect?.();
      }}
    >
      <span className={styles.label}>{text}</span>
    </Item>
  );
}

interface ChoiceProps extends ItemProps {
  /**
   * Does the menu close once the item is chosen? Without it only Enter closes it. A press and
   * Space leave it open, so that several can be changed.
   */
  closeOnSelect?: boolean | undefined;
  /** What the item says. */
  children: ReactNode;
}

function Choice({
  type,
  checked,
  onChoose,
  onClick,
  disabled,
  closeOnSelect,
  children,
  ...props
}: ChoiceProps & { type: "checkbox" | "radio"; checked: boolean; onChoose: () => void }) {
  return (
    <Item
      {...toItem(props)}
      options={{ type, checked, disabled, closeOnSelect }}
      onClick={(event) => {
        onClick?.(event);
        onChoose();
      }}
    >
      <span className={styles.label}>{children}</span>
      <Tick className={styles.tick} />
    </Item>
  );
}

export type MenuCheckboxItemProps = ChoiceProps & {
  /** Runs once each time the user turns the item on or off. */
  onCheckedChange?: ((checked: boolean) => void) | undefined;
} & (
    | {
        /** Is it on? Use it when the product holds that, and change it in `onCheckedChange`. */
        checked: boolean;
        defaultChecked?: undefined;
      }
    | {
        checked?: undefined;
        /**
         * Is it on at first? From then on the item keeps it, as long as it is on the page.
         * @default false
         */
        defaultChecked?: boolean | undefined;
      }
  );

/** An item that is on or off. */
export function MenuCheckboxItem({
  checked,
  defaultChecked = false,
  onCheckedChange,
  ...props
}: MenuCheckboxItemProps) {
  const [kept, keep] = useState(defaultChecked);
  const isChecked = checked ?? kept;
  return (
    <Choice
      {...props}
      type="checkbox"
      checked={isChecked}
      onChoose={() => {
        keep(!isChecked);
        onCheckedChange?.(!isChecked);
      }}
    />
  );
}

interface GroupProps extends Omit<HTMLAttributes<HTMLDivElement>, "role" | "defaultValue"> {
  /** The items. */
  children: ReactNode;
  /** Receives the `<div>` around the title and the items. */
  ref?: Ref<HTMLDivElement> | undefined;
}

function Group({ label, children, ...props }: GroupProps & { label?: ReactNode }) {
  const id = useId();
  return (
    // biome-ignore lint/a11y/useSemanticElements: a <fieldset> is not allowed in a menu.
    <div {...(label != null && { "aria-labelledby": id })} {...props} role="group">
      {label != null && (
        <div id={id} className={styles.title}>
          {label}
        </div>
      )}
      {children}
    </div>
  );
}

export interface MenuGroupProps extends GroupProps {
  /** The title above the items. Screen readers say it with the first one of them. */
  label: ReactNode;
}

/** Items that belong together, with a title. */
export const MenuGroup: (props: MenuGroupProps) => ReactNode = Group;

const RadioContext = createContext<
  { value: string | undefined; choose(value: string): void } | undefined
>(undefined);

export type MenuRadioGroupProps = GroupProps & {
  /** The title above the items. Without it, give the group an `aria-label`. */
  label?: ReactNode;
  /** Runs once each time the user chooses another item, with its value. */
  onValueChange?: ((value: string) => void) | undefined;
} & (
    | {
        /**
         * The value of the chosen item, when the product keeps it. Change it in `onValueChange`.
         * With one that no item has, none is chosen.
         */
        value: string;
        defaultValue?: undefined;
      }
    | {
        value?: undefined;
        /** The value of the item that is chosen at first. From then on the group keeps it. */
        defaultValue?: string | undefined;
      }
  );

/** Items of which one is chosen, each a `<MenuRadioItem>`. */
export function MenuRadioGroup({
  value,
  defaultValue,
  onValueChange,
  ...props
}: MenuRadioGroupProps) {
  const [kept, keep] = useState(defaultValue);
  const current = value ?? kept;
  /** What the product has heard last. Its answer can take a while. */
  const told = useRef(current);
  useLayoutEffect(() => {
    told.current = current;
  }, [current]);
  const choose = (next: string) => {
    if (next === current && next === told.current) return;
    told.current = next;
    keep(next);
    onValueChange?.(next);
  };
  return (
    <RadioContext value={{ value: current, choose }}>
      <Group {...props} />
    </RadioContext>
  );
}

export interface MenuRadioItemProps extends ChoiceProps {
  /** What `value` of `<MenuRadioGroup>` calls this item. No two may have the same. */
  value: string;
}

/** One of the items of a `<MenuRadioGroup>`. */
export function MenuRadioItem({ value, ...props }: MenuRadioItemProps) {
  const group = use(RadioContext);
  if (!group) throw new Error("<MenuRadioItem> has to be inside of a <MenuRadioGroup>.");
  return (
    <Choice
      {...props}
      type="radio"
      checked={group.value === value}
      onChoose={() => group.choose(value)}
    />
  );
}

export interface MenuSeparatorProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "role"> {
  /** Receives the `<div>`. */
  ref?: Ref<HTMLDivElement> | undefined;
}

/** A line between items that do not belong together. */
export function MenuSeparator({ className, ...props }: MenuSeparatorProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: an <hr> has styles of its own in many products.
    <div {...props} role="separator" className={join(styles.separator, className)} />
  );
}

export interface MenuEmptyProps extends Omit<PropsOf<typeof Item>, "render"> {
  /** Says that there is nothing to choose. */
  children: ReactNode;
}

/** What the menu shows instead of items. It has focus then, so that screen readers say it. */
export function MenuEmpty({ className, children, ...props }: MenuEmptyProps) {
  return (
    <Item
      {...props}
      options={{ disabled: true }}
      className={join(styles.item, styles.empty, className)}
    >
      <span className={styles.label}>{children}</span>
    </Item>
  );
}

export interface MenuSubProps {
  /** Runs after the submenu has opened or closed, with the reason: `(open, { reason })`. */
  onOpenChange?: ((open: boolean, details: OpenChangeDetails) => void) | undefined;
  /** A `<MenuSubTrigger>` and a `<MenuContent>`. */
  children: ReactNode;
}

/** Holds a menu inside of a menu. Goes between the items, and renders no element. */
export function MenuSub({ onOpenChange, children }: MenuSubProps) {
  const parent = menu.useBehavior((it) => it);
  const wrap = use(WrapContext);
  return <menu.Root options={{ parent, onOpenChange, wrap }}>{children}</menu.Root>;
}

export interface MenuSubTriggerProps
  extends Omit<PropsOf<typeof SubTrigger>, "children" | "onSelect"> {
  /** What the item says. Also names the submenu for screen readers. */
  children: ReactNode;
  /**
   * Takes the item out of use, and the submenu with it.
   * @default false
   */
  disabled?: boolean | undefined;
  /** What typing finds the item by. Without it that is its text. */
  searchText?: string | undefined;
}

/**
 * The item that opens a submenu: with a press, with the arrow key that points to it, or when
 * the mouse rests on it.
 */
export function MenuSubTrigger({
  disabled,
  searchText,
  className,
  children,
  ...props
}: MenuSubTriggerProps) {
  return (
    <SubTrigger
      {...props}
      data-search-text={searchText}
      options={{ disabled }}
      className={join(styles.item, className)}
    >
      <span className={styles.label}>{children}</span>
      <svg className={styles.chevron} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="m7.5 4.5 5.5 5.5-5.5 5.5"
          stroke="currentColor"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </SubTrigger>
  );
}
