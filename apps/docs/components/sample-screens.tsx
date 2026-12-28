"use client";

import {
  AmountField,
  Badge,
  Button,
  Card,
  CardTitle,
  Field,
  FilterChips,
  FilterChipsItem,
  ListItem,
  ListItemGroup,
  SegmentedControl,
  SegmentedControlItem,
  TextField,
} from "@tidebase-ui/react";
import { Bus, ShoppingBasket, Soup, Ticket, TriangleAlert } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

/** `spent` is the sum of this month before anything is added here. */
const categories = {
  식비: { color: 1, icon: <Soup />, spent: 486200 },
  생활: { color: 2, icon: <ShoppingBasket />, spent: 271500 },
  여가: { color: 3, icon: <Ticket />, spent: 163000 },
  교통: { color: 4, icon: <Bus />, spent: 148600 },
} as const;
type Category = keyof typeof categories;
const names = Object.keys(categories) as Category[];

interface Entry {
  id: number;
  shop: string;
  category: Category;
  amount: number;
  day: "오늘" | "어제";
}

/** The newest first. Every category has some, so no filter leaves the list empty. */
const earlier: Entry[] = [
  { id: -1, shop: "새벽김밥", category: "식비", amount: 8500, day: "오늘" },
  { id: -2, shop: "심야 택시", category: "교통", amount: 14200, day: "오늘" },
  { id: -3, shop: "모퉁이책방", category: "여가", amount: 32000, day: "어제" },
  { id: -4, shop: "골목마트", category: "생활", amount: 27400, day: "어제" },
  { id: -5, shop: "모퉁이 식당", category: "식비", amount: 11000, day: "어제" },
  { id: -6, shop: "언덕버스", category: "교통", amount: 1500, day: "어제" },
  { id: -7, shop: "골목세탁소", category: "생활", amount: 9000, day: "어제" },
];

const budget = 1200000;
const inWon = (amount: number) => `${amount.toLocaleString("ko")}원`;
const add = (amounts: number[]) => amounts.reduce((sum, it) => sum + it, 0);

const subscribe = () => () => {};
/** Is React there, or is this still the page as the build made it? */
const useIsReady = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

/** Three small screens that work together, on the background of a product. */
export function SampleScreens() {
  const [added, setAdded] = useState<Entry[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const spent = names.map((name) => ({
    name,
    amount:
      categories[name].spent +
      add(added.filter(({ category }) => category === name).map(({ amount }) => amount)),
  }));
  const total = add(spent.map(({ amount }) => amount));
  return (
    <div className="board not-prose @container" data-sample-screens>
      <div className="grid items-start gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
        <AddEntry
          total={total}
          onSave={(entry) => {
            setAdded((all) => [{ ...entry, id: all.length }, ...all]);
            // Or else a filter could hide what was just saved.
            setChosen([]);
          }}
        />
        <History entries={[...added, ...earlier]} chosen={chosen} onChoose={setChosen} />
        <Summary spent={spent} total={total} />
      </div>
    </div>
  );
}

const noShop = "가게 이름을 적어 주세요.";

interface AddEntryProps {
  /** The sum of this month, with what was saved. */
  total: number;
  onSave: (entry: Omit<Entry, "id">) => void;
}

function AddEntry({ total, onSave }: AddEntryProps) {
  const [saved, setSaved] = useState("");
  const isReady = useIsReady();
  return (
    <Card>
      <CardTitle render={<h3>내역 추가</h3>} />
      <form
        className="grid gap-[18px]"
        // What was saved is not what the fields say from here on.
        onInput={() => setSaved("")}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const shop = String(data.get("shop")).trim();
          const amount = Number(data.get("amount"));
          // The items below have no other values.
          const category = data.get("category") as Category;
          onSave({ shop, amount, category, day: "오늘" });
          setSaved(`${shop}에서 쓴 ${inWon(amount)}을 저장했습니다.`);
        }}
      >
        <Field label="금액">
          <AmountField
            name="amount"
            required
            defaultValue={18500}
            min={1}
            // The sums still fit on a small phone after many of these.
            max={1000000}
            errorMessages={{
              valueMissing: "금액을 적어 주세요.",
              rangeUnderflow: "1원부터 적을 수 있습니다.",
              rangeOverflow: "1,000,000원까지 적을 수 있습니다.",
            }}
          />
        </Field>
        <Field label="분류">
          <SegmentedControl variant="chips" name="category" defaultValue="식비">
            {names.map((name) => (
              <SegmentedControlItem key={name} value={name} startIcon={categories[name].icon}>
                {name}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </Field>
        <Field label="가게" description="영수증에 적힌 이름">
          <TextField
            name="shop"
            required
            errorMessages={{ valueMissing: noShop }}
            validate={(shop) => (shop.trim() ? undefined : noShop)}
          />
        </Field>
        <div>
          {/* Before React is there the browser would send the form itself, and load the page
              again without what was typed. */}
          <Button type={isReady ? "submit" : "button"} className="w-full noscript:hidden">
            저장
          </Button>
          <noscript>
            <p>자바스크립트를 켜야 저장할 수 있습니다.</p>
          </noscript>
          {/* With the sum, it says something new when the same is saved again. */}
          <output className="block wrap-anywhere not-empty:mt-3">
            {saved && `${saved} 이번 달 쓴 돈은 ${inWon(total)}입니다.`}
          </output>
        </div>
      </form>
    </Card>
  );
}

interface HistoryProps {
  entries: Entry[];
  chosen: string[];
  onChoose: (chosen: string[]) => void;
}

function History({ entries, chosen, onChoose }: HistoryProps) {
  // Nothing chosen means that nothing is left out.
  const shown = entries.filter(({ category }) => !chosen.length || chosen.includes(category));
  return (
    <Card>
      <CardTitle render={<h3>내역</h3>} />
      <FilterChips aria-label="보일 분류" value={chosen} onValueChange={onChoose}>
        {names.map((name) => (
          <FilterChipsItem key={name} value={name} startIcon={categories[name].icon}>
            {name}
          </FilterChipsItem>
        ))}
      </FilterChips>
      <ListItemGroup aria-label="최근 내역" className="mt-3">
        {shown.slice(0, 5).map(({ id, shop, category, amount, day }) => (
          <ListItem
            key={id}
            startIcon={categories[category].icon}
            category={categories[category].color}
            description={`${category} · ${day}`}
            amount={amount}
            amountSign="minus"
          >
            {shop}
          </ListItem>
        ))}
      </ListItemGroup>
    </Card>
  );
}

interface SummaryProps {
  spent: { name: Category; amount: number }[];
  total: number;
}

function Summary({ spent, total }: SummaryProps) {
  const isOver = total > budget;
  return (
    <Card className="@2xl:col-span-2 @5xl:col-span-1">
      <div className="grid gap-x-10 gap-y-4 @2xl:grid-cols-2 @5xl:grid-cols-1">
        {/* The sum looks at how wide this is. */}
        <div className="@container">
          <CardTitle
            className="mb-1"
            render={<h3>이번 달 쓴 돈</h3>}
            end={
              // Always there, or a screen reader would not say what comes into it.
              <output>
                {isOver && (
                  <Badge tone="danger" startIcon={<TriangleAlert />}>
                    예산 넘음
                  </Badge>
                )}
              </output>
            }
          />
          <p className="total">
            {total.toLocaleString("ko")}
            <span className="won">원</span>
          </p>
          <dl className="budget">
            <div>
              <dt>{isOver ? "넘은 금액" : "남은 예산"}</dt>
              <dd>{inWon(Math.abs(budget - total))}</dd>
            </div>
            <div>
              <dt>한 달 예산</dt>
              <dd>{inWon(budget)}</dd>
            </div>
          </dl>
        </div>
        {/* On a phone the sum is enough. */}
        <ListItemGroup aria-label="분류별 금액" className="hidden @2xl:block">
          {spent.map(({ name, amount }) => (
            <ListItem
              key={name}
              startIcon={categories[name].icon}
              category={categories[name].color}
              amount={amount}
              amountSign="none"
            >
              {name}
            </ListItem>
          ))}
        </ListItemGroup>
      </div>
    </Card>
  );
}
