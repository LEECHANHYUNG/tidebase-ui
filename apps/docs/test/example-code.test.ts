import { globSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { cutJsx, readExample } from "../lib/example-code";

// What shows of an example on the site is up to reading.test.ts.

const names = globSync("*/*.tsx", { cwd: join(import.meta.dirname, "../examples") }).map((name) =>
  name.replace(/\.tsx$/, ""),
);
const example = (...body: string[]) =>
  ["export default function Example() {", ...body, "}", ""].join("\n");

test("only the examples that return no JSX of their own show as a whole", () => {
  expect(names.length).toBeGreaterThan(25);
  // One that is new in here needs a reason: readers then see its whole file at first.
  expect(names.filter((name) => readExample(name).jsx === undefined)).toEqual(["theme/picker"]);
});

test.each([
  [
    "a line of it looks like the end of the function",
    example(
      "  return (",
      "    <>",
      "      <pre>{`function a() {",
      "}",
      "`}</pre>",
      "      <Button>취소</Button>",
      "    </>",
      "  );",
    ),
  ],
  [
    "its lines have indents of their own",
    example(
      "  return (",
      "    <Textarea",
      "      defaultValue={`첫 줄",
      "      여섯 칸 들여 쓴 줄`}",
      "    />",
      "  );",
    ),
  ],
  [
    "it is inside of another one",
    example(
      "  return (",
      "    <Textarea",
      `      defaultValue={\`\${isLong ? \`첫 줄`,
      `      둘째 줄\` : ""}\`}`,
      "    />",
      "  );",
    ),
  ],
  [
    "only the code inside of it goes on",
    example("  return (", `    <p>{\`모두 \${[`, `      "가",`, `    ].join()}\`}</p>`, "  );"),
  ],
  [
    "it is outside of the component",
    `const text = \`첫 줄\n둘째 줄\`;\n\n${example("  return <p>{text}</p>;")}`,
  ],
])("nothing is cut out of a file with text in backticks over several lines: %s", (_, file) => {
  expect(cutJsx(file)).toBeUndefined();
});

test.each([
  "<p>{`한 줄`}</p>",
  `<p>{\`\${count}개\`}</p>`,
  `<p>{\`\${isOpen ? \`\${count}개\` : "없음"}\`}</p>`,
  `<p>{\`\${sum({ of: [1, 2] })}원 } {\`}</p>`,
  "<p>{`백틱 \\` 하나`}</p>",
  `<p>\${price} {\`원\`}</p>`,
])("text in backticks on one line is cut as ever: %s", (jsx) => {
  expect(cutJsx(example(`  return ${jsx};`))).toBe(jsx);
  expect(cutJsx(example("  return (", `    ${jsx}`, "  );"))).toBe(jsx);
  expect(cutJsx(example("  return (", "    <>", `      ${jsx}`, "    </>", "  );"))).toBe(jsx);
});
