"use server";

export interface Answer {
  /** Goes up with every answer, so that a test can wait for the next one. */
  count: number;
  shop: string;
  memo: string;
  error?: string;
}

/** Saves slowly, and knows only one shop that does not exist. */
export async function save(before: Answer, data: FormData): Promise<Answer> {
  const shop = String(data.get("shop"));
  const memo = String(data.get("memo"));
  await new Promise((done) => setTimeout(done, 700));
  const count = before.count + 1;
  if (shop.startsWith("없는")) return { count, shop, memo, error: "없는 가게예요." };
  return { count, shop: "", memo: "" };
}
