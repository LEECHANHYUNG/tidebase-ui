import {
  Card,
  CardTitle,
  EmptyState,
  FilterChips,
  FilterChipsItem,
  IconButton,
  ListItem,
  ListItemGroup,
  TextField,
} from "@tidebase-ui/react";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@tidebase-ui/react/experimental";
import { Download, Ellipsis, Search, SearchX } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./list.module.css";
import { type Category, categories, categoryIds, type Transaction } from "./sample-data";
import { Screen } from "./screen";
import screenStyles from "./screen.module.css";
import { search } from "./search";
import { add } from "./sums";
import { type Texts, writeWon } from "./texts";

export interface ListProps {
  texts: Texts;
  /** The latest first. */
  transactions: readonly Transaction[];
  /** What the search field says at first. */
  query?: string;
}

interface Filter {
  query: string;
  /** Without any, all show. */
  chosen: readonly Category[];
  hasIncome: boolean;
}

/** What was spent and earned on each day, to search and to filter. */
export function List({ texts, transactions, query = "" }: ListProps) {
  const [initial] = useState<Filter>({ query, chosen: [], hasIncome: true });
  const [filter, setFilter] = useState(initial);
  const [order, setOrder] = useState("newest");

  const found = search(transactions, filter.query).filter(({ category }) =>
    category === "income"
      ? filter.hasIncome && filter.chosen.length === 0
      : filter.chosen.length === 0 || filter.chosen.includes(category),
  );
  const shown = order === "newest" ? found : found.toReversed();
  const days = [...new Set(shown.map(({ date }) => date.getTime()))];
  const result = found.length > 0 ? texts.list.found(found.length) : texts.list.none;
  const status = useStatus(filter, initial, result);

  return (
    <Screen
      texts={texts}
      title={texts.list.title}
      current="list"
      end={
        <ViewMenu
          texts={texts}
          order={order}
          onOrderChange={setOrder}
          hasIncome={filter.hasIncome}
          onHasIncomeChange={(hasIncome) => setFilter({ ...filter, hasIncome })}
        />
      }
    >
      <TextField
        type="search"
        className={styles.search}
        aria-label={texts.list.search}
        placeholder={texts.list.placeholder}
        startIcon={<Search />}
        value={filter.query}
        onValueChange={(query) => setFilter({ ...filter, query })}
      />
      <CategoryChips
        texts={texts}
        chosen={filter.chosen}
        onChosenChange={(chosen) => setFilter({ ...filter, chosen })}
      />
      <p className={styles.status} role="status">
        {status}
      </p>
      {days.length > 0 ? (
        <div className={screenStyles.cards}>
          {days.map((day) => (
            <Day
              key={day}
              texts={texts}
              date={new Date(day)}
              transactions={shown.filter(({ date }) => date.getTime() === day)}
            />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState icon={<SearchX />} description={texts.list.noneHint}>
            {texts.list.none}
          </EmptyState>
        </Card>
      )}
    </Screen>
  );
}

/** Long enough for most people to type the next letter. */
const PAUSE = 1000;

/**
 * What screen readers say about the list: nothing at first, and after a change only once the
 * user pauses. It is empty until then, or else the same count twice would be no news.
 */
function useStatus(filter: Filter, initial: Filter, text: string) {
  const [said, say] = useState<{ about: Filter; text: string }>();
  useEffect(() => {
    if (filter === initial) return;
    const timer = setTimeout(() => say({ about: filter, text }), PAUSE);
    return () => clearTimeout(timer);
  }, [filter, initial, text]);
  return said?.about === filter ? said.text : "";
}

const ALL = "all";

interface CategoryChipsProps {
  texts: Texts;
  chosen: readonly Category[];
  onChosenChange: (chosen: Category[]) => void;
}

/** The first chip is on while no other is, and turns the others off. */
function CategoryChips({ texts, chosen, onChosenChange }: CategoryChipsProps) {
  const hasAll = chosen.length === 0;
  return (
    <FilterChips
      className={styles.chips}
      aria-label={texts.list.filter}
      value={hasAll ? [ALL] : chosen}
      onValueChange={(next) =>
        onChosenChange(
          !hasAll && next.includes(ALL) ? [] : categoryIds.filter((id) => next.includes(id)),
        )
      }
    >
      <FilterChipsItem value={ALL}>{texts.list.all}</FilterChipsItem>
      {categoryIds.map((id) => (
        <FilterChipsItem key={id} value={id}>
          {texts.categories[id]}
        </FilterChipsItem>
      ))}
    </FilterChips>
  );
}

interface ViewMenuProps {
  texts: Texts;
  order: string;
  onOrderChange: (order: string) => void;
  hasIncome: boolean;
  onHasIncomeChange: (hasIncome: boolean) => void;
}

function ViewMenu({ texts, order, onOrderChange, hasIncome, onHasIncomeChange }: ViewMenuProps) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <IconButton label={texts.list.view} variant="subtle" tone="neutral">
            <Ellipsis />
          </IconButton>
        }
      />
      <MenuContent>
        <MenuRadioGroup label={texts.list.order} value={order} onValueChange={onOrderChange}>
          <MenuRadioItem value="newest">{texts.list.newest}</MenuRadioItem>
          <MenuRadioItem value="oldest">{texts.list.oldest}</MenuRadioItem>
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuGroup label={texts.list.include}>
          <MenuCheckboxItem checked={hasIncome} onCheckedChange={onHasIncomeChange}>
            {texts.list.income}
          </MenuCheckboxItem>
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}

interface DayProps {
  texts: Texts;
  date: Date;
  transactions: Transaction[];
}

function Day({ texts, date, transactions }: DayProps) {
  const name = texts.list.day(date);
  const expenses = transactions.filter(({ category }) => category !== "income");
  const spent = add(expenses.map(({ amount }) => amount));
  return (
    <Card>
      <CardTitle
        size="small"
        end={expenses.length > 0 ? texts.list.spent(writeWon(spent, texts)) : undefined}
      >
        {name}
      </CardTitle>
      <ListItemGroup aria-label={name}>
        {transactions.map(({ id, shop, memo, amount, category }) => {
          const isIncome = category === "income";
          const kind = isIncome ? texts.list.income : texts.categories[category];
          return (
            <ListItem
              key={id}
              startIcon={isIncome ? <Download /> : categories[category].icon}
              description={memo ? `${kind} · ${memo}` : kind}
              amount={amount}
              amountSign={isIncome ? "plus" : "minus"}
            >
              {shop}
            </ListItem>
          );
        })}
      </ListItemGroup>
    </Card>
  );
}
