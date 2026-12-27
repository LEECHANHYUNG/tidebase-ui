import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import { createPopup, createRovingFocus } from "@tidebase-ui/react/experimental/behaviors";
import { describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { attach } from "./attach.ts";
import { container, render, watchProblems } from "./render.tsx";

const trigger = (name = "Edit") => page.getByRole("button", { name });
const menu = () => page.getByRole("menu");
const settle = () => new Promise((done) => setTimeout(done, 50));

describe("a <label> of the trigger", () => {
  const ui = (
    <>
      <label htmlFor="unit">
        <span>Unit</span>
      </label>
      <Menu>
        <MenuTrigger>Won</MenuTrigger>
        <MenuContent aria-label="Units">
          <MenuItem onSelect={() => {}}>Dollar</MenuItem>
        </MenuContent>
      </Menu>
    </>
  );

  test("opens the menu, and closes it with the next press", async () => {
    render(ui);
    await expect.element(trigger("Won")).toBeVisible();
    // The product cannot choose the `id`, so it points the label at the one that is there.
    const button = container.querySelector("button")!;
    container.querySelector("label")!.htmlFor = button.id;
    await page.getByText("Unit", { exact: true }).click();
    await expect.element(menu()).toBeVisible();
    await page.getByText("Unit", { exact: true }).click();
    await settle();
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });
});

describe("a text field that keeps focus while the menu is open", () => {
  async function openByTouch() {
    render(
      <>
        <textarea aria-label="Note" defaultValue={"one\ntwo\nthree"} />
        <Menu>
          <MenuTrigger>Edit</MenuTrigger>
          <MenuContent>
            <MenuItem onSelect={() => {}}>two</MenuItem>
          </MenuContent>
        </Menu>
      </>,
    );
    await page.getByRole("textbox").click();
    const field = page.getByRole("textbox").element() as HTMLTextAreaElement;
    const button = trigger().element() as HTMLElement;
    button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
    button.click();
    await expect.element(menu()).toBeVisible();
    expect(document.activeElement).toBe(field);
    return field;
  }

  test("Shift with an arrow key still selects text", async () => {
    const field = await openByTouch();
    field.setSelectionRange(0, 0);
    await userEvent.keyboard("{Shift>}{ArrowDown}{/Shift}");
    expect(document.activeElement).toBe(field);
    expect(field.selectionEnd - field.selectionStart).toBeGreaterThan(0);
  });

  test("what is typed goes to the field", async () => {
    const field = await openByTouch();
    field.setSelectionRange(0, 0);
    await userEvent.keyboard("t w");
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe("t wone\ntwo\nthree");
  });
});

describe("popups on top of one another", () => {
  function build(id: string) {
    const popup = createPopup({
      role: "menu",
      ids: { trigger: `${id}-trigger`, content: `${id}-content` },
      name: { label: id },
      items: createRovingFocus({ itemRole: "menuitem" }),
    });
    attach("button", popup.parts.trigger, container, popup).element.textContent = id;
    const content = attach("div", popup.parts.content, container, popup);
    attach("div", popup.parts.item, content.element, popup).element.textContent = `${id} item`;
    return popup;
  }

  test("Escape closes one at a time, the last one first", async () => {
    const [lower, upper] = [build("lower"), build("upper")];
    lower.open("program", { focus: "keep" });
    upper.open("program", { focus: "keep" });
    expect([lower.isOpen(), upper.isOpen()]).toEqual([true, true]);
    await userEvent.keyboard("{Escape}");
    expect([lower.isOpen(), upper.isOpen()]).toEqual([true, false]);
    await userEvent.keyboard("{Escape}");
    expect([lower.isOpen(), upper.isOpen()]).toEqual([false, false]);
  });
});

describe("a key that is held down on an item", () => {
  test.each(["{Enter>6/}", "[Space>6/]"])(
    "%s does not press the button that gets focus",
    async (keys) => {
      const pressed = vi.fn();
      render(
        <>
          <Menu>
            <MenuTrigger>Edit</MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={() => (trigger("Delete").element() as HTMLElement).focus()}>
                Remove
              </MenuItem>
            </MenuContent>
          </Menu>
          <button onClick={pressed}>Delete</button>
        </>,
      );
      await expect.element(trigger()).toBeVisible();
      (trigger().element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("menuitem")).toHaveFocus();
      await userEvent.keyboard(keys);
      await expect.element(trigger("Delete")).toHaveFocus();
      expect(pressed).not.toHaveBeenCalled();
      // The next press is one of its own.
      await userEvent.keyboard("{Enter}");
      expect(pressed).toHaveBeenCalledTimes(1);
    },
  );
});

describe("what is missing", () => {
  const item = <MenuItem onSelect={() => {}}>Item</MenuItem>;

  test("a trigger without a name", async () => {
    const problems = watchProblems();
    render(
      <Menu>
        <MenuTrigger>
          <svg aria-hidden="true" />
        </MenuTrigger>
        <MenuContent>{item}</MenuContent>
      </Menu>,
    );
    await expect.poll(() => String(problems)).toContain("no name for screen readers");
  });

  test("the trigger", async () => {
    const problems = watchProblems();
    render(
      <Menu>
        <MenuContent>{item}</MenuContent>
      </Menu>,
    );
    // It waits a while, because a component in `render` can draw its button late.
    await expect
      .poll(() => String(problems), { timeout: 3000 })
      .toContain("`trigger` part is not on the page");
  });

  test("the content, once someone has tried to open it", async () => {
    const problems = watchProblems();
    render(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
      </Menu>,
    );
    await trigger().click();
    await trigger().click();
    await expect.poll(() => String(problems)).toContain("`content` part");
  });

  test("an item that is an ordinary button", async () => {
    const problems = watchProblems();
    render(
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent>
          <button>Copy</button>
        </MenuContent>
      </Menu>,
    );
    await expect.poll(() => String(problems)).toContain("a <button> in it that is not an item");
  });
});
