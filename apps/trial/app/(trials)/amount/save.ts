"use server";

export interface Answer {
  /** Goes up with every answer, so that a test can wait for the next one. */
  count: number;
  /** Exactly what the form has sent. */
  got: string;
  amount: number | null;
  trip: number | null;
  error?: string;
}

/** Saves slowly, and has a limit that only the server knows. */
export async function save(before: Answer, data: FormData): Promise<Answer> {
  const [amount, trip] = ["amount", "trip"].map((name) => String(data.get(name)));
  await new Promise((done) => setTimeout(done, 500));
  const answer = { count: before.count + 1, got: `${amount} / ${trip}` };
  if (Number(amount) > 1000000) {
    return {
      ...answer,
      amount: Number(amount),
      trip: trip ? Number(trip) : null,
      error: "남은 예산보다 많아요.",
    };
  }
  return { ...answer, amount: null, trip: 12.5 };
}
