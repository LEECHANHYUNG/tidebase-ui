import { examples } from "@/examples";
import { forChecks } from "@/lib/checks";

export const metadata = forChecks("styles.css만 있는 예제");

export default function Page() {
  return (
    <main>
      <h1>styles.css만 있는 예제</h1>
      {Object.entries(examples).map(([name, Content]) => (
        <section key={name} aria-label={name} data-example={name}>
          <Content />
        </section>
      ))}
    </main>
  );
}
