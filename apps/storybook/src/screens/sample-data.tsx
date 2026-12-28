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
