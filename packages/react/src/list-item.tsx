"use client";

import {
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  useEffect,
  useRef,
} from "react";
import { type AmountSign, writeAmount } from "./amount-text.ts";
import { symbolOf } from "./currency.ts";
import { Icon } from "./icon.tsx";
import { join } from "./join.ts";
import * as styles from "./list-item.css.ts";
import { useMessages } from "./messages.tsx";
import { resolveRender, useRender } from "./render.ts";

export interface ListItemGroupProps extends HTMLAttributes<HTMLUListElement> {
  /** The items, each a `<ListItem>`. */
  children: ReactNode;
  /** Receives the `<ul>`. */
  ref?: Ref<HTMLUListElement> | undefined;
}

/**
 * A list on a card. Its rows reach 12px past it at the start and the end, so that their text
 * lines up with the title of the card.
 */
export function ListItemGroup({ className, ...props }: ListItemGroupProps) {
  return (
    // biome-ignore lint/a11y/noRedundantRoles: Safari takes the role away from a list without marks.
    <ul role="list" {...props} className={join(styles.group, className)} />
  );
}

interface ListItemOwnProps extends HTMLAttributes<HTMLElement> {
  /** The title. */
  children: ReactNode;
  /** More about it, on the line below. */
  description?: ReactNode;
  /**
   * One `<svg>` at the start: an icon of Lucide, such as `<Soup />`, or one of the product.
   * Screen readers skip it, so the text has to say the same.
   */
  startIcon?: ReactNode;
  /** The color of a category, behind `startIcon`. Without it the color is a quiet gray. */
  category?: 1 | 2 | 3 | 4 | 5;
  /**
   * The currency of `amount`, by its code of ISO 4217. It decides how many decimals there are
   * and which symbol shows.
   * @default "KRW"
   */
  currency?: string | undefined;
  /**
   * What shows next to `amount` instead of the symbol. For the won it is the word that
   * `<MessagesProvider>` has for it.
   */
  currencyLabel?: string | undefined;
  /** Runs when the row is pressed anywhere. The row is then a button. */
  onClick?: HTMLAttributes<HTMLElement>["onClick"];
  /**
   * A link that the whole row becomes, such as `<Link href="/history/1" />`. It has to pass on
   * every prop and end up as `<a href>`.
   */
  render?: ReactElement;
  /** Receives the `<button>`, the `<a>` that `render` draws, or else the `<div>`. */
  ref?: Ref<HTMLElement> | undefined;
}

/** An amount cannot come without its sign, or an expense would look like an income. */
type ListItemAmountProps =
  | {
      /** An amount of money, at the end. The component writes the sign, commas and currency. */
      amount: number;
      /**
       * What shows before `amount`: `minus` for money that went out, `plus` for money that came
       * in, `none` for a sum that is neither. A number below 0 always shows a minus.
       */
      amountSign: AmountSign;
    }
  | { amount?: undefined; amountSign?: undefined };

export type ListItemProps = ListItemOwnProps & ListItemAmountProps;

const LINK = { selector: "a[href]", words: "a link with `href`" };

/**
 * One row of a `<ListItemGroup>`. With `render` all of it is a link, with `onClick` a button,
 * and without both it cannot be pressed. `className`, `style` and `hidden` go to the `<li>`,
 * and every other prop to the tag inside.
 */
export function ListItem({
  children,
  description,
  startIcon,
  category,
  amount,
  amountSign,
  currency: givenCurrency = "KRW",
  currencyLabel,
  render,
  className,
  style,
  hidden,
  ref,
  ...props
}: ListItemProps) {
  const messages = useMessages();
  const node = useRef<HTMLElement>(null);
  const link = resolveRender(render);
  const isButton = !link && props.onClick !== undefined;

  const currency = givenCurrency.toUpperCase();
  const unit = currencyLabel ?? (currency === "KRW" ? messages.won : symbolOf(currency));
  const text = amount === undefined ? "" : writeAmount(amount, amountSign, currency, unit);
  const isUnclear =
    amount !== undefined && (text === "" || !amountSign || (amount < 0 && amountSign === "plus"));

  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !isUnclear) return;
    if (typeof amount !== "number") {
      // Data without types can bring this.
      const given = typeof amount === "string" ? `"${amount}"` : String(amount);
      console.error(
        `<ListItem>: \`amount\` is ${given}, which is not a number, so no amount shows. Leave it out when there is none.`,
      );
      return;
    }
    console.error(
      text === ""
        ? `<ListItem>: it cannot show the amount ${amount}. It has to be small enough for a number to be exact.`
        : `<ListItem>: \`amountSign\` is ${amountSign} for the amount ${amount}, so nobody can tell whether money went out or came in.`,
    );
  }, [isUnclear, text, amount, amountSign]);

  const row = useRender({
    component: "ListItem",
    tag: isButton ? "button" : "div",
    element: link,
    allowed: LINK,
    node,
    props: {
      ...props,
      ...(isButton && { type: "button" }),
      ref,
      className: join(styles.row, (link || isButton) && styles.pressable),
      // The spaces are not drawn. They keep the words apart in the name of the link or button.
      children: (
        <>
          {/* Not only `null`: `condition && <Soup />` is `false`. */}
          {startIcon ? (
            <span className={join(styles.circle, category && styles.categories[category])}>
              <Icon>{startIcon}</Icon>
            </span>
          ) : null}
          <span className={styles.content}>
            <span className={styles.title}>{children}</span>{" "}
            {description != null && (
              <span
                className={styles.description}
                data-income={amountSign === "plus" ? "" : undefined}
              >
                {description}
              </span>
            )}
          </span>{" "}
          {text !== "" && <span className={styles.amount}>{text}</span>}
        </>
      ),
    },
  });
  return (
    <li className={join(styles.item, className)} style={style} hidden={hidden}>
      {row}
    </li>
  );
}
