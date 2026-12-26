import { Button, IconButton, koMessages, MessagesProvider } from "@tidebase-ui/react";
import { Plus } from "lucide-react";
import { afterEach, expect, test } from "vitest";
import { commands, page } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import { Messages } from "./fixture.tsx";
import { container, hydrateFully, render } from "./render.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const said = () => document.querySelector("[data-tide-announcer]")?.textContent;

afterEach(() => document.querySelector("[data-tide-announcer]")?.remove());

test("without a bundle the built-in words are English", async () => {
  render(<Button pending>Save</Button>);
  await expect.element(button("Save")).toHaveAccessibleDescription("In progress");
  await expect.poll(said).toBe("In progress");
});

test("one provider around the app makes every component speak Korean", async () => {
  render(
    <MessagesProvider messages={koMessages}>
      <Button pending>저장</Button>
      <IconButton label="더하기" pending>
        <Plus />
      </IconButton>
    </MessagesProvider>,
  );
  await expect.element(button("저장")).toHaveAccessibleDescription("처리 중");
  await expect.element(button("더하기")).toHaveAccessibleDescription("처리 중");
  await expect.poll(said).toBe("처리 중처리 중");
});

test("a prop wins over the bundle, and the closest provider over the ones around it", async () => {
  render(
    <MessagesProvider messages={koMessages}>
      <Button pending pendingLabel="저장하는 중">
        저장
      </Button>
      <MessagesProvider messages={{ ...koMessages, pending: "보내는 중" }}>
        <Button pending>보내기</Button>
      </MessagesProvider>
    </MessagesProvider>,
  );
  await expect.element(button("저장")).toHaveAccessibleDescription("저장하는 중");
  await expect.element(button("보내기")).toHaveAccessibleDescription("보내는 중");
});

test("the HTML of the server already has the words of the bundle", async () => {
  const html = await commands.renderOnServer("messages");
  expect(html).toContain("처리 중");
  expect(html).not.toContain("In progress");
  const problems = await hydrateFully(html, <Messages />);
  await expect.element(button("저장")).toHaveAccessibleDescription("처리 중");
  expect(container.innerHTML).toContain("처리 중");
  expect(problems).toEqual([]);
});

test("the check above does notice a mismatch", async () => {
  const html = await commands.renderOnServer("messages");
  expect(await hydrateFully(html.replace("처리 중", "In progress"), <Messages />)).not.toEqual([]);
});
