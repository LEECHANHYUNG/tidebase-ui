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
  list: {
    title: string;
    /** The name of the search field, which shows only `placeholder`. */
    search: string;
    placeholder: string;
    filter: string;
    all: string;
    day: (date: Date) => string;
    spent: (amount: string) => string;
    income: string;
    none: string;
    noneHint: string;
    /** For screen readers, once the list has changed. Without any, they hear `none`. */
    found: (count: number) => string;
    view: string;
    order: string;
    newest: string;
    oldest: string;
    include: string;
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
  list: {
    title: "소비 내역",
    search: "내역 찾기",
    placeholder: "가게 이름이나 메모 찾기",
    filter: "분류",
    all: "전체",
    day: (date) =>
      date.toLocaleDateString("ko", { month: "long", day: "numeric", weekday: "long" }),
    spent: (amount) => `지출 ${amount}`,
    income: "수입",
    none: "맞는 내역이 없어요",
    noneHint: "다른 말로 찾거나 분류를 바꿔 보세요.",
    found: (count) => `내역 ${count}건`,
    view: "보기 방식",
    order: "순서",
    newest: "최근 날짜부터",
    oldest: "오래된 날짜부터",
    include: "함께 보기",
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
  list: {
    title: "Transactions of this month",
    search: "Search transactions",
    placeholder: "Search by shop or memo",
    filter: "Categories",
    all: "Everything at once",
    day: (date) =>
      date.toLocaleDateString("en", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
    spent: (amount) => `Total spending ${amount}`,
    income: "Income and reimbursements",
    none: "There are no transactions that match",
    noneHint: "Try to search for something else, or choose other categories.",
    found: (count) => `${count} transactions found`,
    view: "View options",
    order: "Order of the transactions",
    newest: "Most recent days first",
    oldest: "Oldest days first",
    include: "Also include in the list",
  },
};
