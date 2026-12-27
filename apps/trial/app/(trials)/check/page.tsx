import { Checkbox, Field, koMessages, MessagesProvider, Switch } from "@tidebase-ui/react";
import Link from "next/link";
import { CheckForm, Held } from "./check-form";

/** Stays a server component: it draws them without a `"use client"` of its own. */
export default async function Page({ searchParams }: PageProps<"/check">) {
  const isDark = (await searchParams).theme === "dark";
  return (
    <main className="form-trial" data-theme={isDark ? "dark" : undefined}>
      <h1>체크박스와 스위치 시험</h1>
      <nav>
        <Link href={isDark ? "/check" : "/check?theme=dark"}>테마 바꾸기</Link>
      </nav>
      <MessagesProvider messages={koMessages}>
        <h2>저장</h2>
        <CheckForm />

        <h2>직접 다루기</h2>
        <Held />

        <h2>상태</h2>
        <Field label="읽기 전용 스위치">
          <Switch readOnly defaultChecked />
        </Field>
        <Field label="비활성 스위치">
          <Switch disabled defaultChecked />
        </Field>
        <Field label="비활성 체크박스">
          <Checkbox disabled defaultChecked />
        </Field>
        <div className="space" />
      </MessagesProvider>
    </main>
  );
}
