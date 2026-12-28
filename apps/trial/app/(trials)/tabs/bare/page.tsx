import { SlowViews } from "../slow-views";

/** The same as `/tabs/slow`, without a `loading.tsx`. */
export default function Page({ searchParams }: PageProps<"/tabs/bare">) {
  return <SlowViews path="/tabs/bare" searchParams={searchParams} />;
}
