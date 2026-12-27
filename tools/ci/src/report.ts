import { appendFileSync } from "node:fs";

/** Prints Markdown, and on GitHub also puts it on the page of the run. */
export function report(markdown: string): void {
  console.log(markdown);
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) appendFileSync(summary, `${markdown}\n\n`);
}

/** Shows a warning on the pull request. Nothing fails because of it. */
export function warn(title: string, message: string): void {
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: Turborepo does not run this.
  if (process.env.GITHUB_ACTIONS) console.log(`::warning title=${title}::${message}`);
}
