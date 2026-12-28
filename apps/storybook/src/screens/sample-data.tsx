import { Bus, LayoutGrid, ShoppingBasket, Soup, Ticket } from "lucide-react";

// Made up, like everything on the sample screens. The amounts are those in docs/design.

/** What tells the categories apart. Their names are in `texts.ts`. */
export const categories = {
  food: { color: 1, icon: <Soup /> },
  living: { color: 2, icon: <ShoppingBasket /> },
  leisure: { color: 3, icon: <Ticket /> },
  transport: { color: 4, icon: <Bus /> },
  other: { color: 5, icon: <LayoutGrid /> },
} as const;
export type Category = keyof typeof categories;
export const categoryIds = Object.keys(categories) as Category[];

/** Saturday, 26 December 2026. Fixed, so that the screens look the same every day. */
export const today = new Date(2026, 11, 26);

export interface Month {
  budget: number;
  /** What was spent so far. */
  spent: Record<Category, number>;
}

export const december: Month = {
  budget: 1500000,
  spent: { food: 486200, living: 271500, leisure: 163000, transport: 148600, other: 115000 },
};

/** Adds up to 12,345,678. */
export const expensiveDecember: Month = {
  budget: 15000000,
  spent: { food: 5120300, living: 2840500, leisure: 1736900, transport: 1502478, other: 1145500 },
};

export const overspentDecember: Month = { ...december, budget: 1000000 };

export const unspentDecember: Month = {
  budget: 1500000,
  spent: { food: 0, living: 0, leisure: 0, transport: 0, other: 0 },
};

export interface Transaction {
  id: string;
  date: Date;
  shop: string;
  memo?: string;
  /** Above 0, for money that came in as well. */
  amount: number;
  category: Category | "income";
}

type Row = [
  day: number,
  shop: string,
  category: Transaction["category"],
  amount: number,
  memo?: string,
];
const inDecember = (rows: Row[]): Transaction[] =>
  rows.map(([day, shop, category, amount, memo], index) => ({
    id: String(index),
    date: new Date(2026, 11, day),
    shop,
    category,
    amount,
    ...(memo && { memo }),
  }));

/** The latest first. Those of the first three days are in docs/design. */
export const transactions = inDecember([
  [26, "새벽김밥", "food", 8500],
  [26, "모퉁이책방", "leisure", 32000],
  [25, "달밤국수", "food", 24000],
  [25, "심야 택시", "transport", 14800],
  [24, "12월 월급", "income", 2850000],
  [24, "온동네마트", "living", 67300],
  [24, "한걸음약국", "other", 12400],
  [23, "골목슈퍼", "living", 9400, "달걀, 우유"],
  [23, "바람카페", "food", 5800, "회의 전 커피"],
  [22, "버스 정기권", "transport", 55000],
  [22, "달빛극장", "leisure", 15000, "심야 영화"],
  [21, "모서리식당", "food", 12000, "과일도 샀음"],
]);

export const expensiveTransactions = inDecember([
  [26, "온동네가구", "living", 12345678, "거실을 새로 꾸미려고 산 것"],
  [26, "달빛여행사", "leisure", 9876543],
  [25, "아파트 잔금", "other", 1234567890],
  [24, "12월 월급과 성과급", "income", 123456789],
]);

export const longEnglishTransactions = inDecember([
  [26, "The Little Bakery around the Corner", "food", 8500, "Breakfast for the whole office"],
  [26, "Independent Booksellers Cooperative", "leisure", 32000],
  [25, "Airport Express Transportation", "transport", 14800, "Shared with three colleagues"],
  [24, "Salary including the annual performance bonus", "income", 2850000],
  [24, "Neighborhood Supermarket", "living", 67300, "Eggs, milk and cleaning supplies"],
]);
