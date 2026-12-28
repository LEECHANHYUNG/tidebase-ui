"use server";

const wait = () => new Promise((done) => setTimeout(done, 700));

export async function deleteEntry(name: string): Promise<{ error?: string }> {
  await wait();
  return name === "월세" ? { error: "이번 달 월세는 지울 수 없어요." } : {};
}

export interface Answer {
  /** Goes up with every answer. */
  count: number;
  /** What was saved, or else what was sent and is wrong. */
  shop: string;
  error?: string;
}

/** Knows only one shop that does not exist. */
export async function addShop(before: Answer, data: FormData): Promise<Answer> {
  await wait();
  const [count, shop] = [before.count + 1, String(data.get("shop"))];
  return shop.startsWith("없는") ? { count, shop, error: "없는 가게예요." } : { count, shop };
}
