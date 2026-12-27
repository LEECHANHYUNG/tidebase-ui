import { AmountField, Field, koMessages, MessagesProvider } from "@tidebase-ui/react";
import Link from "next/link";
import { AmountForm, Half } from "./amount-form";

/** Stays a server component: it draws amounts without a `"use client"` of its own. */
export default async function Page({ searchParams }: PageProps<"/amount">) {
  const isDark = (await searchParams).theme === "dark";
  return (
    <main className="form-trial" data-theme={isDark ? "dark" : undefined}>
      <h1>금액 입력창 시험</h1>
      <nav>
        <Link href={isDark ? "/amount" : "/amount?theme=dark"}>테마 바꾸기</Link>
      </nav>
      <MessagesProvider messages={koMessages}>
        <h2>저장</h2>
        <AmountForm />

        <h2>직접 다루기</h2>
        <Half />

        <h2>상태</h2>
        <div className="form">
          <div className="small-screen">
            <Field label="좁은 카드">
              <AmountField defaultValue={12345678} />
            </Field>
          </div>
          <Field label="읽기 전용">
            <AmountField readOnly defaultValue={18500} />
          </Field>
          <Field label="비활성">
            <AmountField disabled defaultValue={18500} />
          </Field>
        </div>
        <div className="space" />
      </MessagesProvider>
    </main>
  );
}
