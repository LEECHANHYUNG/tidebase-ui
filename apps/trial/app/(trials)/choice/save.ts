"use server";

export interface Answer {
  /** Goes up with every answer, so that a test can wait for the next one. */
  count: number;
  kind: string;
  category: string;
  error?: string;
}

/** Saves slowly, and takes no income for food. */
export async function save(before: Answer, data: FormData): Promise<Answer> {
  const kind = String(data.get("kind"));
  const category = String(data.get("category"));
  await new Promise((done) => setTimeout(done, 700));
  const count = before.count + 1;
  if (kind === "in" && category === "food") {
    return { count, kind, category, error: "수입에는 식비를 쓸 수 없어요." };
  }
  return { count, kind, category };
}
