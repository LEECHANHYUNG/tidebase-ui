import { SlowViews } from "../slow-views";

/** What waits has a place to show that, in `loading.tsx`. */
export default function Page({ searchParams }: PageProps<"/tabs/slow">) {
  return <SlowViews path="/tabs/slow" searchParams={searchParams} />;
}
