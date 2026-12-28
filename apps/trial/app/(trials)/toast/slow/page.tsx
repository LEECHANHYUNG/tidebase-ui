import { setTimeout as wait } from "node:timers/promises";

export default async function Page() {
  await wait(1000);
  return <h1>느린 화면</h1>;
}
