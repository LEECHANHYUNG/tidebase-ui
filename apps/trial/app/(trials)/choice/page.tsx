import {
  Field,
  FilterChips,
  FilterChipsItem,
  koMessages,
  MessagesProvider,
  SegmentedControl,
  SegmentedControlItem,
} from "@tidebase-ui/react";
import Link from "next/link";
import { ChoiceForm, FilterTrial } from "./choice-form";

/** Stays a server component: it draws both without a `"use client"` of its own. */
export default async function Page({ searchParams }: PageProps<"/choice">) {
  const isDark = (await searchParams).theme === "dark";
  return (
    <main className="form-trial" data-theme={isDark ? "dark" : undefined}>
      <h1>고르기 시험</h1>
      <nav>
        <Link href={isDark ? "/choice" : "/choice?theme=dark"}>테마 바꾸기</Link>
      </nav>
      <MessagesProvider messages={koMessages}>
        <h2>저장</h2>
        <ChoiceForm />

        <h2>필터</h2>
        <FilterTrial />

        <h2>상태</h2>
        <div className="form">
          <Field label="읽기 전용">
            <SegmentedControl defaultValue="out" readOnly>
              <SegmentedControlItem value="out">나간 돈</SegmentedControlItem>
              <SegmentedControlItem value="in">들어온 돈</SegmentedControlItem>
            </SegmentedControl>
          </Field>
          <Field label="비활성">
            <SegmentedControl defaultValue="out" disabled>
              <SegmentedControlItem value="out">쓴 돈</SegmentedControlItem>
              <SegmentedControlItem value="in">번 돈</SegmentedControlItem>
            </SegmentedControl>
          </Field>
          <FilterChips aria-label="서버가 그린 칩" defaultValue={["card"]}>
            <FilterChipsItem value="card">카드</FilterChipsItem>
            <FilterChipsItem value="cash">현금</FilterChipsItem>
            <FilterChipsItem value="point" disabled>
              포인트
            </FilterChipsItem>
          </FilterChips>
        </div>
        <div className="space" />
      </MessagesProvider>
    </main>
  );
}
