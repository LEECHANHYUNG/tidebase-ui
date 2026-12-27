import type { Metadata } from "next";

/** For pages that only the tests and manual checks open. */
export const forChecks = (title: string): Metadata => ({
  title: `시험: ${title}`,
  robots: { index: false, follow: false },
});
