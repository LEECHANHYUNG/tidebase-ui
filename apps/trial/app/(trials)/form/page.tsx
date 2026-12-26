import { Field, koMessages, MessagesProvider, Textarea, TextField } from "@tidebase-ui/react";
import Link from "next/link";
import { SearchTrial, ShopForm } from "./shop-form";

/** Stays a server component: it draws fields without a `"use client"` of its own. */
export default async function Page({ searchParams }: PageProps<"/form">) {
  const isDark = (await searchParams).theme === "dark";
  return (
    <main className="form-trial" data-theme={isDark ? "dark" : undefined}>
      <h1>입력창 시험</h1>
      <nav>
        <Link href={isDark ? "/form" : "/form?theme=dark"}>테마 바꾸기</Link>
      </nav>
      <MessagesProvider messages={koMessages}>
        <h2>저장</h2>
        <ShopForm />

        <h2>찾기</h2>
        <SearchTrial />

        <h2>종류</h2>
        <form className="form">
          <Field label="날짜">
            <TextField type="date" name="date" />
          </Field>
          <Field label="시각">
            <TextField type="time" name="time" defaultValue="12:30" />
          </Field>
          <Field label="숫자">
            <TextField type="number" name="number" inputMode="numeric" />
          </Field>
          <Field label="이메일">
            <TextField type="email" name="email" autoComplete="email" />
          </Field>
          <Field label="읽기 전용">
            <TextField readOnly defaultValue="모퉁이 식당" />
          </Field>
          <Field label="비활성">
            <Textarea disabled defaultValue="친구와 점심" />
          </Field>
        </form>
        <div className="space" />
      </MessagesProvider>
    </main>
  );
}
