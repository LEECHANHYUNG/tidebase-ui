import { koMessages, type Messages } from "@tidebase-ui/react";
import type { Category } from "./sample-data";

/** The words of the sample screens in one language. */
export interface Texts {
  lang: string;
  /** The built-in words of tidebase. It does not export the English ones, which it starts with. */
  messages?: Messages;
  /** What is before and after an amount in won. */
  won: readonly [before: string, after: string];
  screens: { label: string; summary: string; list: string; add: string };
  categories: Record<Category, string>;
  summary: {
    month: (date: Date) => string;
    spent: string;
    budgetUsed: string;
    /** Below the bar, where this day would be if every day cost the same. */
    day: (date: Date) => string;
    left: string;
    budget: string;
    perDay: (days: number, amount: string) => string;
    /** Instead of `perDay`, when more than the budget is spent. */
    overspent: (amount: string) => string;
    shares: string;
  };
}

export const writeWon = (amount: number, { won: [before, after] }: Texts) =>
  `${before}${amount.toLocaleString("en")}${after}`;

export const ko: Texts = {
  lang: "ko",
  messages: koMessages,
  won: ["", "원"],
  screens: { label: "주요 화면", summary: "요약", list: "내역", add: "추가" },
  categories: { food: "식비", living: "생활", leisure: "여가", transport: "교통", other: "기타" },
  summary: {
    month: (date) => `${date.getFullYear()}년 ${date.getMonth() + 1}월`,
    spent: "이번 달 쓴 돈",
    budgetUsed: "예산에서 쓴 비율",
    day: (date) => `${date.getDate()}일`,
    left: "남은 예산",
    budget: "한 달 예산",
    perDay: (days, amount) => `남은 ${days}일 동안 하루에 ${amount}까지 쓸 수 있어요`,
    overspent: (amount) => `예산보다 ${amount} 더 썼어요`,
    shares: "분류별 비율",
  },
};

/** Longer than a product would write it, to see that nothing gets too wide. */
export const longEnglish: Texts = {
  lang: "en",
  won: ["₩", ""],
  screens: {
    label: "Main screens",
    summary: "Monthly overview",
    list: "Transactions",
    add: "Add an expense",
  },
  categories: {
    food: "Groceries, restaurants and coffee",
    living: "Household and everyday supplies",
    leisure: "Entertainment, books and hobbies",
    transport: "Public transportation and taxis",
    other: "Uncategorized or miscellaneous",
  },
  summary: {
    month: (date) =>
      `Spending overview for ${date.toLocaleDateString("en", { month: "long", year: "numeric" })}`,
    spent: "Total amount spent so far this month",
    budgetUsed: "Share of the budget that is spent",
    day: (date) => date.toLocaleDateString("en", { month: "short", day: "numeric" }),
    left: "Remaining budget for this month",
    budget: "Total monthly budget",
    perDay: (days, amount) =>
      `You can spend up to ${amount} a day for the remaining ${days} days of this month`,
    overspent: (amount) => `You have spent ${amount} more than the budget for this month`,
    shares: "Distribution of spending by category",
  },
};
