"use server";

export interface Answer {
  /** Goes up with every answer, so that a test can wait for the next one. */
  count: number;
  /** Exactly what the form has sent. */
  got: string;
  agree: boolean;
  alerts: boolean;
  days: string[];
  error?: string;
}

/** Saves slowly, and has a rule that only the server knows. */
export async function save(before: Answer, data: FormData): Promise<Answer> {
  const days = data.getAll("days").map(String);
  await new Promise((done) => setTimeout(done, 500));
  const answer = {
    count: before.count + 1,
    got: ["agree", "alerts", "locked", "days"].map((it) => data.getAll(it).join("+")).join(" / "),
    agree: data.has("agree"),
    alerts: data.has("alerts"),
    days,
  };
  return days.includes("sun") ? { ...answer, error: "일요일은 이미 쉬는 날이에요." } : answer;
}
