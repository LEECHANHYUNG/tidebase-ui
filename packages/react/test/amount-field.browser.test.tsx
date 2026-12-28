import {
  AmountField,
  Button,
  Field,
  koMessages,
  MessagesProvider,
  TextField,
} from "@tidebase-ui/react";
import {
  Activity,
  type ComponentProps,
  createRef,
  type ReactNode,
  startTransition,
  useActionState,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import { commands, page, server, userEvent } from "vitest/browser";
import "@tidebase-ui/react/styles.css";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import { box, look, paste, put, REDO, send, tag, UNDO } from "./amount.ts";
import { expectAccessible } from "./axe.ts";
import { AmountFields, AmountsFromServer } from "./fixture.tsx";
import { container, hydrate, hydrateFully, render, watchProblems } from "./render.tsx";

type Props = ComponentProps<typeof AmountField>;
const Amount = (props: Props) => <AmountField aria-label="Amount" {...props} />;
const inForm = (props: Props = {}) => (
  <form>
    <Amount name="amount" {...props} />
  </form>
);
const form = () => container.querySelector("form") as HTMLFormElement;
/** What the form would send right now. */
const sent = () => new FormData(form()).get("amount");
/** The effect of a parent runs after all of those of its children. */
function Watched({ onEffect, children }: { onEffect: () => void; children: ReactNode }) {
  useEffect(onEffect, [onEffect]);
  return children;
}
/**
 * Renders for the first time, and waits until the effects run for good. While developing, React
 * stops them once and starts them again, on a busy computer much later. That puts right whatever
 * is not a finished amount yet, such as `12.` or half a character.
 */
async function renderFully(ui: ReactNode): Promise<void> {
  let runs = 0;
  await new Promise<void>((done) => {
    const onEffect = () => {
      if (++runs === 2) done();
    };
    render(<Watched onEffect={onEffect}>{ui}</Watched>);
  });
}
/** Longer than anything here waits before it does something. */
const settle = () => new Promise((done) => setTimeout(done, 100));
/** Changes the text like the browser, around React. */
const setText = (text: string, node = tag()) =>
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(node, text);

/**
 * A change that the browser makes by itself, and only then tells of. `sign` is the text and the
 * caret after it. Phones do this for every key, and then nobody can stop it.
 */
function change(inputType: string, sign: string, { cancelable = false, data = "" } = {}): void {
  const node = tag();
  const event = { inputType, bubbles: true, data: data || null };
  node.dispatchEvent(new InputEvent("beforeinput", { ...event, cancelable }));
  setText(sign.replace("|", ""));
  node.setSelectionRange(sign.indexOf("|"), sign.indexOf("|"));
  node.dispatchEvent(new InputEvent("input", event));
}

/** What `text` is, while a character of it is still being put together. */
function composeMadeUp(text: string): void {
  const event = { bubbles: true, isComposing: true, inputType: "insertCompositionText" };
  tag().dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
  setText(text);
  tag().dispatchEvent(new InputEvent("input", event));
}

const wordMod = server.platform === "darwin" ? "Alt" : "Control";
/** Deletes a word. How much that is, only the browser knows. */
const wordKey = (key: "Backspace" | "Delete") => `{${wordMod}>}{${key}}{/${wordMod}}`;

afterEach(() => {
  document.querySelector("[data-tide-announcer]")?.remove();
  document.documentElement.removeAttribute("style");
  document.documentElement.removeAttribute("data-theme");
  // Closes the bubble of the browser. In Firefox it would outlive its field.
  (document.activeElement as HTMLElement | null)?.blur();
});

describe("typing", () => {
  test("commas come while typing, and every step is told and sent as a plain number", async () => {
    const onValueChange = vi.fn();
    render(inForm({ onValueChange }));
    await box().click();
    const seen: string[] = [];
    for (const key of "1234567") {
      await userEvent.keyboard(key);
      seen.push(look());
    }
    expect(seen).toEqual(["1|", "12|", "123|", "1,234|", "12,345|", "123,456|", "1,234,567|"]);
    expect(onValueChange.mock.calls.flat()).toEqual([1, 12, 123, 1234, 12345, 123456, 1234567]);
    expect(sent()).toBe("1234567");
  });

  test("an empty field is `null`, and not the same as 0", async () => {
    const onValueChange = vi.fn();
    render(inForm({ onValueChange }));
    await box().click();
    expect(sent()).toBe("");
    await userEvent.keyboard("0");
    expect([look(), sent()]).toEqual(["0|", "0"]);
    await userEvent.keyboard("{Backspace}");
    expect([look(), sent()]).toEqual(["|", ""]);
    expect(onValueChange.mock.calls.flat()).toEqual([0, null]);
  });

  test.each([
    ["-5000", "5,000|"],
    ["1a2b3", "123|"],
    ["12.50", "1,250|"],
    ["1e3", "13|"],
    ["+1 2,3", "123|"],
    ["007", "7|"],
    ["000", "0|"],
    ["050", "50|"],
  ])("won: the keys %s make %s", async (keys, result) => {
    render(<Amount />);
    await box().click();
    await userEvent.keyboard(keys);
    expect(look()).toBe(result);
  });

  test.each([
    [".", "0.|", 0],
    [".5", "0.5|", 0.5],
    ["12.", "12.|", 12],
    ["0.0", "0.0|", 0],
    ["0.10", "0.10|", 0.1],
    ["1234.567", "1,234.56|", 1234.56],
    ["1.2.3", "1.23|", 1.23],
    ["-1.5", "1.5|", 1.5],
  ])("dollars: the keys %s make %s", async (keys, result, amount) => {
    const onValueChange = vi.fn();
    await renderFully(inForm({ currency: "USD", onValueChange }));
    await box().click();
    await userEvent.keyboard(keys);
    await settle();
    expect(look()).toBe(result);
    expect(sent()).toBe(String(amount));
    expect(onValueChange).toHaveBeenLastCalledWith(amount);
  });

  test.each([
    ["JPY", "12.5", "125|"],
    ["KWD", "1.2345", "1.234|"],
    ["usd", "1.234", "1.23|"],
    ["IDR", "1.50", "1.50|"],
  ])("%s has its own number of decimals", async (currency, keys, result) => {
    render(<Amount currency={currency} />);
    await box().click();
    await userEvent.keyboard(keys);
    expect(look()).toBe(result);
  });

  test("on leaving, an unfinished amount looks like any other one, and is still the same", async () => {
    const onValueChange = vi.fn();
    render(inForm({ currency: "USD", onValueChange }));
    for (const [keys, text, amount] of [
      ["12.", "12", "12"],
      ["0.5", "0.50", "0.5"],
      [".", "0", "0"],
      ["0.00", "0", "0"],
    ] as const) {
      await box().click();
      await userEvent.keyboard(keys);
      expect(sent()).toBe(amount);
      onValueChange.mockClear();
      tag().blur();
      expect([tag().value, sent()]).toEqual([text, amount]);
      expect(onValueChange).not.toHaveBeenCalled();
      await userEvent.clear(box());
    }
  });

  // Then the window loses focus, but the field is still where the user types.
  test("on going to another window and back, an unfinished amount can be finished", async () => {
    render(inForm({ currency: "USD" }));
    await box().click();
    await userEvent.keyboard("12.");
    tag().dispatchEvent(new FocusEvent("blur"));
    expect([look(), sent()]).toEqual(["12.|", "12"]);
    tag().dispatchEvent(new FocusEvent("focus"));
    await userEvent.keyboard("5");
    expect([look(), sent()]).toEqual(["12.5|", "12.5"]);
    tag().blur();
    expect([tag().value, sent()]).toEqual(["12.50", "12.5"]);
  });

  test("a digit too many does nothing, up to the largest amount that a number keeps", async () => {
    render(
      <>
        <Amount defaultValue={Number.MAX_SAFE_INTEGER} />
        <Amount aria-label="Dollars" currency="USD" />
      </>,
    );
    await put("9,007,199,254,740,991|");
    await userEvent.keyboard("0");
    expect(look()).toBe("9,007,199,254,740,991|");
    await userEvent.keyboard("{Backspace}2");
    expect(look()).toBe("900,719,925,474,099|");
    await userEvent.keyboard("1");
    expect(look()).toBe("9,007,199,254,740,991|");

    await box("Dollars").click();
    await userEvent.keyboard("99999999999999.999");
    expect(look("Dollars")).toBe("9,999,999,999,999.99|");
    // Not as many digits as in won: with one more, a number would lose some of the cents.
    await userEvent.clear(box("Dollars"));
    await box("Dollars").click();
    await userEvent.keyboard("12345678901234.56");
    expect(look("Dollars")).toBe("1,234,567,890,123.56|");
  });

  test("letters, signs and digits are gone even for the product: `onChange` has the final text", async () => {
    const texts: string[] = [];
    render(<Amount onChange={(event) => texts.push(event.target.value)} />);
    await box().click();
    await userEvent.keyboard("12a34");
    expect(texts).toEqual(["1", "12", "123", "1,234"]);
  });
});

describe("the caret", () => {
  test.each([
    // From, the key, to.
    ["1,234,5|67", "{Backspace}", "123,4|67"],
    ["12,3|45", "{Delete}", "1,23|5"],
    ["12|,345", "{Delete}", "1,2|45"],
    ["12,|345", "{Backspace}", "1|,345"],
    ["12|,345", "{Backspace}", "1|,345"],
    ["12,|345", "{Delete}", "1,2|45"],
    ["1,2|34", "9", "12,9|34"],
    ["|1,234", "5", "5|1,234"],
    ["123|", "4", "1,234|"],
    ["1,[23]4", "{Backspace}", "1|4"],
    ["1,[23]4", "9", "19|4"],
    ["[1,234]", "7", "7|"],
    ["1[,]234", "{Backspace}", "|234"],
    ["1[,2]34", "0", "1,0|34"],
    ["|1,234", "{Backspace}", "|1,234"],
    ["1,234|", "{Delete}", "1,234|"],
    // Whoever deletes the 1 of 1,000 is about to type another digit there.
    ["1|,000", "{Backspace}", "|000"],
    ["1|,000", "{Backspace}5", "5|,000"],
    ["1|,000,000", "{Backspace}25", "25|,000,000"],
    ["|100", "0", "|100"],
  ])("%s and %s: %s", async (from, keys, to) => {
    render(<Amount defaultValue={Number(from.replace(/\D/g, ""))} />);
    await put(from);
    await userEvent.keyboard(keys);
    expect(look()).toBe(to);
  });

  // Safari says "backward" for both keys once something is selected.
  test("a selected comma takes the digit after it along with Delete", async () => {
    render(<Amount defaultValue={1234} />);
    await put("1[,]234");
    await userEvent.keyboard("{Delete}");
    expect(look()).toBe(server.browser === "webkit" ? "|234" : "1|34");
  });

  test.each([
    ["|5.25", "{Delete}", "|.25"],
    ["|5.25", "{Delete}7", "7|.25"],
    ["12.|50", "{Backspace}", "1,2|50"],
    ["12.|50", "7", "12.|50"],
    ["1|,234.50", ".", "1|,234.50"],
  ])("dollars, %s and %s: %s", async (from, keys, to) => {
    render(<Amount currency="USD" defaultValue={Number(from.replace(/[|,]/g, ""))} />);
    await put(from);
    await userEvent.keyboard(keys);
    expect(look()).toBe(to);
  });

  test("zeros that were left at the start are gone after leaving", async () => {
    render(inForm({ defaultValue: 1050 }));
    await put("1|,050");
    await userEvent.keyboard("{Backspace}");
    expect([look(), sent()]).toEqual(["|050", "50"]);
    tag().blur();
    await expect.element(box()).toHaveValue("50");
  });

  // As a paste this could be half a dollar. Here everyone can see where it comes from.
  test("`0,500` that is left of 10,500 is still an amount", async () => {
    render(inForm({ defaultValue: 10500 }));
    await put("1|0,500");
    await userEvent.keyboard("{Backspace}");
    expect([look(), sent()]).toEqual(["|0,500", "500"]);
    change("insertText", "2|0,500", { data: "2" });
    await settle();
    expect([look(), sent()]).toEqual(["2|0,500", "20500"]);
    await userEvent.keyboard("{Backspace}");
    await put("0,50|0");
    await userEvent.keyboard("{Backspace}");
    expect([look(), sent()]).toEqual(["5|0", "50"]);
  });

  test("a paste in the middle lands there", async () => {
    render(<Amount defaultValue={1200} />);
    await put("1,2|00");
    await paste("34,567");
    expect(look()).toBe("123,456,7|00");
  });

  test("a cut takes the digits along, and leaves an amount", async () => {
    render(inForm({ defaultValue: 1234567 }));
    await put("1,2[34],567");
    await userEvent.cut();
    expect([look(), sent()]).toEqual(["12|,567", "12567"]);
    await put("12,567|");
    await userEvent.paste();
    expect([look(), sent()]).toEqual(["1,256,734|", "1256734"]);
  });
});

/** The browser changes the text first, and the field puts it right afterwards. */
describe("a change that the field only hears of", () => {
  const digits = (text: string) => text.replaceAll(",", "");
  const signs = [
    "1,000,0|00",
    "1,00|0,000",
    "10,0|00",
    "120,0|00",
    "1,111,1|11",
    "11,1|11,111",
    "1,234,5|67",
    "12,3|45,678",
    "100,000|",
    "|100,000",
  ];
  test.each(
    (["Backspace", "Delete"] as const).flatMap((key) => signs.map((sign) => [key, sign] as const)),
  )("a word goes with %s, and the caret is where an <input> has it: %s", async (key, sign) => {
    // The same keys in a field that nobody helps.
    const plain = document.body.appendChild(document.createElement("input"));
    plain.value = sign.replace("|", "");
    plain.focus();
    plain.setSelectionRange(sign.indexOf("|"), sign.indexOf("|"));
    await userEvent.keyboard(wordKey(key));
    await userEvent.keyboard("7");
    const { value, selectionStart } = plain;
    plain.remove();
    const expected = `${digits(value.slice(0, selectionStart as number))}|${digits(value.slice(selectionStart as number))}`;

    await renderFully(inForm({ defaultValue: Number(digits(sign).replace("|", "")) }));
    await put(sign);
    await userEvent.keyboard(wordKey(key));
    await settle();
    await userEvent.keyboard("7");
    expect(digits(look())).toBe(expected);
    expect(sent()).toBe(expected.replace("|", ""));
  });

  test.each([
    // From, what the browser does, what it leaves, what that becomes, and then 7.
    ["1,000,0|00", "deleteContentBackward", "1,000,|00", "100,0|00", "1,000,7|00"],
    ["1,000,|000", "deleteContentForward", "1,000,|00", "100,0|00", "1,000,7|00"],
    ["1,000,0|00", "deleteWordBackward", "1,000,|00", "100,0|00", "1,000,7|00"],
    ["1,000,00|0", "deleteWordBackward", "1,000,|0", "10,00|0", "100,07|0"],
    ["1,|000,000", "deleteWordForward", "1,|,000", "1|,000", "17|,000"],
    ["1,234,5|67", "deleteContentBackward", "1,234,|67", "123,4|67", "1,234,7|67"],
    ["1,234,|567", "deleteContentForward", "1,234,|67", "123,4|67", "1,234,7|67"],
    ["1,0[00,0]00", "deleteContentBackward", "1,0|00", "1,0|00", "10,7|00"],
    ["1,0[00,0]00", "deleteByCut", "1,0|00", "1,0|00", "10,7|00"],
    ["12,|345", "deleteContentBackward", "12|345", "1|,345", "17|,345"],
    ["12|,345", "deleteContentForward", "12|345", "1,2|45", "12,7|45"],
  ])("%s, %s, and nobody can stop it", async (from, inputType, given, to, then) => {
    for (const cancelable of [false, true]) {
      // With "true" the field would have made these changes by itself.
      if (cancelable && !inputType.includes("Word")) continue;
      render(
        <div key={String(cancelable)}>
          {inForm({ defaultValue: Number(digits(from).replace(/\D/g, "")) })}
        </div>,
      );
      await put(from);
      change(inputType, given, { cancelable });
      await settle();
      expect(look()).toBe(to);
      await userEvent.keyboard("7");
      expect([look(), sent()]).toEqual([then, digits(then).replace("|", "")]);
    }
  });

  test.each([
    ["1,000,0|00", "0", "1,000,00|00", "10,000,0|00"],
    ["1,|000,000", "0", "1,0|000,000", "10|,000,000"],
    ["1,111,|111", "1", "1,111,1|111", "11,111,|111"],
    ["1,234,|567", "9", "1,234,9|567", "12,349,|567"],
    ["1,0[00,0]00", "0", "1,00|00", "10,0|00"],
    ["1,0|00", "00", "1,000|00", "100,0|00"],
  ])("%s and %s, and nobody can stop it", async (from, data, given, to) => {
    render(inForm({ defaultValue: Number(from.replace(/\D/g, "")) }));
    await put(from);
    change("insertText", given, { data });
    await settle();
    const place = (sign: string) => digits(sign);
    expect(place(look())).toBe(place(to));
    expect(sent()).toBe(digits(to).replace("|", ""));
  });

  test("a key that comes before the text is put right does not change what was deleted", async () => {
    render(inForm({ defaultValue: 12345 }));
    await put("12|,345");
    change("deleteWordForward", "12|345", { cancelable: true });
    const key = { inputType: "insertText", data: "7", bubbles: true, cancelable: true };
    tag().dispatchEvent(new InputEvent("beforeinput", key));
    expect([look(), sent()]).toEqual(["12,7|45", "12745"]);
  });

  /** Runs once the browser is done with the event, and before the text is put right. */
  function inBetween(action: () => void): void {
    window.addEventListener("input", () => queueMicrotask(action), { capture: true, once: true });
  }

  for (const isHeld of [false, true]) {
    const holder = isHeld ? "the product" : "the field";
    let product: number | null;
    let touch = () => {};
    let remove = () => {};
    function Product({ redraws = false }) {
      const [amount, setAmount] = useState<number | null>(12345867);
      const [, setCount] = useState(0);
      const [isThere, setIsThere] = useState(true);
      product = amount;
      touch = () => setCount((it) => it + 1);
      remove = () => setIsThere(false);
      return (
        isThere &&
        inForm({
          ...(isHeld ? { value: amount } : { defaultValue: 12345867 }),
          onValueChange: setAmount,
          onKeyDown: () => redraws && startTransition(touch),
        })
      );
    }

    test(`the product draws right after it, and ${holder} holds the amount`, async () => {
      await renderFully(<Product />);
      await put("12,345,8|67");
      inBetween(() => flushSync(touch));
      change("deleteWordBackward", "12,345,|67", { cancelable: true });
      await settle();
      expect([look(), sent(), product]).toEqual(["1,234,5|67", "1234567", 1234567]);
    });

    test(`the same with real keys, and ${holder} holds the amount`, async () => {
      for (let round = 0; round < 4; round++) {
        render(<Product key={round} redraws />);
        await put("12,345,8|67");
        await userEvent.keyboard(wordKey("Backspace"));
        await settle();
        expect(sent()).not.toBe("12345867");
        expect([digits(tag().value), String(product)]).toEqual([sent(), sent()]);
      }
    });

    test(`the field goes away right after it, and ${holder} held the amount`, async () => {
      await renderFully(<Product />);
      await put("12,345,8|67");
      inBetween(() => flushSync(remove));
      change("deleteWordBackward", "12,345,|67", { cancelable: true });
      await settle();
      expect(container.querySelector("input")).toBe(null);
      expect(product).toBe(1234567);
    });

    test(`the product draws while a character is put together, and ${holder} holds the amount`, async () => {
      await renderFully(<Product />);
      await put("12,345,867|");
      tag().dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      for (const text of ["１", "１２"]) {
        inBetween(() => flushSync(touch));
        setText(`12,345,867${text}`);
        tag().dispatchEvent(
          new InputEvent("input", {
            bubbles: true,
            isComposing: true,
            inputType: "insertCompositionText",
          }),
        );
        await settle();
        const amount = `12345867${text.length === 1 ? "1" : "12"}`;
        expect([sent(), String(product)]).toEqual([amount, amount]);
      }
      tag().dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
      flushSync(touch);
      await settle();
      expect([look(), sent(), product]).toEqual(["1,234,586,712|", "1234586712", 1234586712]);
    });
  }
});

describe("undo and redo", () => {
  /**
   * Presses until the text is there. Not once more: Safari keeps one list for the whole page,
   * and would go on with the fields of the tests before.
   */
  async function pressUntil(text: string, keys: string): Promise<string[]> {
    const seen: string[] = [];
    while (tag().value !== text && seen.length < 12) {
      await userEvent.keyboard(keys);
      await settle();
      seen.push(look());
    }
    return seen;
  }

  test("they go through the amounts that were there, and what is sent goes along", async () => {
    const onValueChange = vi.fn();
    render(inForm({ onValueChange }));
    await box().click();
    const seen = [""];
    for (const key of ["1", "2", "3", "4", "5", "{ArrowLeft}", "{Backspace}", "8", "a", "9"]) {
      await userEvent.keyboard(key);
      seen.push(tag().value);
    }
    expect(look()).toBe("123,89|5");
    const back = await pressUntil("", UNDO);
    expect([tag().value, sent()]).toEqual(["", ""]);
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    const forth = await pressUntil("123,895", REDO);
    expect([tag().value, sent()]).toEqual(["123,895", "123895"]);
    expect(onValueChange).toHaveBeenLastCalledWith(123895);
    for (const it of [...back, ...forth]) {
      expect(it).toContain("|");
      expect(seen).toContain(it.replace("|", ""));
    }
    // Safari puts everything that was typed without a break into one step.
    if (server.browser !== "webkit") {
      expect(back.map((it) => it.replace("|", ""))).toEqual([
        "12,385",
        "1,235",
        "12,345",
        "1,234",
        "123",
        "",
      ]);
    }
  });

  test("they also work when the product holds the amount", async () => {
    function Held() {
      const [value, setValue] = useState<number | null>(null);
      return inForm({ value, onValueChange: setValue });
    }
    await renderFully(<Held />);
    await box().click();
    await userEvent.keyboard("12345");
    await pressUntil("", UNDO);
    expect([tag().value, sent()]).toEqual(["", ""]);
    await pressUntil("12,345", REDO);
    expect([tag().value, sent()]).toEqual(["12,345", "12345"]);
  });

  test("a cut and a paste are one step each", async () => {
    render(inForm({ defaultValue: 1234567 }));
    await put("1,2[34],567");
    await userEvent.cut();
    expect(look()).toBe("12|,567");
    await settle();
    await paste("₩8,000");
    expect(look()).toBe("128,000|,567");
    const back = await pressUntil("1,234,567", UNDO);
    expect([tag().value, sent()]).toEqual(["1,234,567", "1234567"]);
    if (server.browser !== "webkit") expect(back).toHaveLength(2);
    const forth = await pressUntil("128,000,567", REDO);
    expect(forth).toHaveLength(back.length);
    expect([tag().value, sent()]).toEqual(["128,000,567", "128000567"]);
  });

  // The browser decides how much that is, so the field can only put it right afterwards.
  test("a word that the browser deletes by itself comes back whole", async () => {
    render(inForm({ defaultValue: 1234567 }));
    await put("1,234,5|67");
    await userEvent.keyboard(wordKey("Backspace"));
    const deleted = sent();
    await expect.poll(() => tag().value.replaceAll(",", "")).toBe(deleted);
    await settle();
    expect(tag().value).toMatch(/^(\d{1,3}(,\d{3})*)?$/);
    expect(deleted).not.toBe("1234567");
    await userEvent.keyboard(UNDO);
    await settle();
    expect([tag().value, sent()]).toEqual(["1,234,567", "1234567"]);
    await userEvent.keyboard(REDO);
    await settle();
    expect([tag().value.replaceAll(",", ""), sent()]).toEqual([deleted, deleted]);
  });

  test("a paste that was refused leaves nothing to undo", async () => {
    render(<Amount />);
    await box().click();
    await userEvent.keyboard("12");
    await paste("1만 2천원");
    await userEvent.keyboard(UNDO);
    expect(tag().value).toBe("");
  });
});

describe("a paste", () => {
  const won: [string, string][] = [
    ["12,000원", "12000"],
    ["₩12,000", "12000"],
    [" 12000 ", "12000"],
    ["￦12,000", "12000"],
    ["KRW 12,000", "12000"],
    ["12,000 KRW", "12000"],
    ["\u00a012,000\u00a0원\n", "12000"],
    ["１２，０００원", "12000"],
    ["12,000.00", "12000"],
    ["0012", "12"],
    ["1,234,567,890", "1234567890"],
  ];
  test.each(won)("won: %j is %s", async (text, amount) => {
    render(inForm());
    await box().click();
    await paste(text);
    expect(sent()).toBe(amount);
    expect(look()).toBe(`${Number(amount).toLocaleString("en")}|`);
  });

  const dollars: [string, string][] = [
    ["$1,234.5", "1234.5"],
    ["US$12", "12"],
    ["12.50 USD", "12.5"],
    [".5", "0.5"],
    ["1,234", "1234"],
  ];
  test.each(dollars)("dollars: %j is %s", async (text, amount) => {
    render(inForm({ currency: "USD" }));
    await box().click();
    await paste(text);
    expect(sent()).toBe(amount);
  });

  test.each([
    ["KRW", "12.50"],
    ["KRW", "12.000"],
    ["KRW", "1만 2천원"],
    ["KRW", "-5,000"],
    ["KRW", "−5,000"],
    ["KRW", "(5,000)"],
    ["KRW", "$12"],
    ["KRW", "12,00"],
    ["KRW", "12 000"],
    ["KRW", "12,000원 13,000원"],
    ["KRW", "12,000~13,000"],
    ["KRW", "1e3"],
    ["KRW", "원"],
    ["KRW", "커피"],
    ["KRW", "99999999999999999"],
    ["KRW", "0,500"],
    ["KRW", "０，５００원"],
    ["USD", "0,500"],
    ["USD", "$0,500.25"],
    ["KWD", "0,500"],
    ["USD", "1.234,56"],
    ["USD", "1.234"],
    ["USD", "1,5"],
    ["USD", "₩12"],
    ["USD", "CA$12"],
  ])("%s: %j could be another amount, so everything stays as it is", async (currency, text) => {
    const onValueChange = vi.fn();
    render(inForm({ currency, defaultValue: 7000, onValueChange }));
    for (const from of ["7,[00]0", "[7,000]"]) {
      await put(from);
      await paste(text);
      expect(look()).toBe(from);
    }
    expect(sent()).toBe("7000");
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

test("what the browser fills in is read as a whole, also after a key that did nothing", async () => {
  const onValueChange = vi.fn();
  render(inForm({ defaultValue: 1234, onValueChange }));
  const fill = (text: string) => {
    setText(text);
    tag().dispatchEvent(new InputEvent("input", { bubbles: true }));
  };
  await put("1,234|");
  await userEvent.keyboard("a");
  fill("1,234,567원");
  expect([tag().value, sent()]).toEqual(["1,234,567", "1234567"]);
  await userEvent.keyboard("a");
  fill("1.234,56");
  expect([tag().value, sent()]).toEqual(["1,234,567", "1234567"]);
  fill("");
  expect([tag().value, sent()]).toEqual(["", ""]);
  expect(onValueChange.mock.calls).toEqual([[1234567], [null]]);
});

describe("keyboards that put characters together", () => {
  /** What Android does: no key that says anything, and nobody can stop it. */
  describe.skipIf(server.browser !== "chromium")("for real, in Chromium", () => {
    const compose = (text: string) =>
      send("Input.imeSetComposition", {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      });
    const commit = (text: string) => send("Input.insertText", { text });

    test("text that comes without a key lands once", async () => {
      const onKeyDown = vi.fn();
      const onValueChange = vi.fn();
      render(inForm({ onKeyDown, onValueChange }));
      await box().click();
      for (const digit of "12345") await commit(digit);
      expect([look(), sent()]).toEqual(["12,345|", "12345"]);
      expect(onValueChange.mock.calls.flat()).toEqual([1, 12, 123, 1234, 12345]);
      expect(onKeyDown).not.toHaveBeenCalled();
      await commit("커피");
      await commit("6789원");
      expect([look(), sent()]).toEqual(["123,456,789|", "123456789"]);
    });

    test("digits that are put together count once, and get their commas at the end", async () => {
      const onValueChange = vi.fn();
      render(inForm({ onValueChange, defaultValue: 9 }));
      await put("9|");
      for (const text of ["1", "12", "123", "1234"]) await compose(text);
      expect(tag().value).toBe("91234");
      expect(sent()).toBe("91234");
      expect(onValueChange.mock.calls.flat()).toEqual([91, 912, 9123, 91234]);
      await commit("1234");
      await expect.poll(() => look()).toBe("91,234|");
      expect(onValueChange).toHaveBeenCalledTimes(4);
    });

    test("wide digits of a Japanese keyboard are digits", async () => {
      render(inForm());
      await box().click();
      for (const text of ["１", "１２", "１２３４"]) await compose(text);
      expect(sent()).toBe("1234");
      await commit("１２３４");
      await expect.poll(() => look()).toBe("1,234|");
    });

    test("a letter of Korean goes away once it is complete, and the amount never changes", async () => {
      const onValueChange = vi.fn();
      render(inForm({ onValueChange, defaultValue: 1200 }));
      await put("1,2|00");
      for (const text of ["ㅎ", "하", "한"]) {
        await compose(text);
        expect(sent()).toBe("1200");
      }
      // The next one starts before this one is put right.
      await commit("한");
      await compose("ㄱ");
      await compose("그");
      await commit("그");
      await expect.poll(() => look()).toBe("1,2|00");
      await commit("3");
      expect([look(), sent()]).toEqual(["12,3|00", "12300"]);
      expect(onValueChange.mock.calls).toEqual([[12300]]);
    });

    test("a digit right after such a letter counts once", async () => {
      render(inForm());
      await box().click();
      await compose("ㅎ");
      await commit("ㅎ");
      await commit("1");
      await commit("2");
      await expect.poll(() => look()).toBe("12|");
      expect(sent()).toBe("12");
    });

    test("a key right after a character, before the text is put right", async () => {
      render(inForm({ defaultValue: 1200 }));
      await put("1,2|00");
      await Promise.all([compose("ㅎ"), commit("ㅎ"), commit("5")]);
      await expect.poll(() => look()).toBe("12,5|00");
      expect(sent()).toBe("12500");
    });

    test("an amount that the product does not take goes away, even without a new comma", async () => {
      await renderFully(inForm({ value: 12, onValueChange: () => {} }));
      await put("12|");
      await compose("3");
      expect(sent()).toBe("123");
      await commit("3");
      await expect.poll(() => [tag().value, sent()]).toEqual(["12", "12"]);
    });

    test("a product that holds the amount does not break it", async () => {
      function Held() {
        const [value, setValue] = useState<number | null>(null);
        return inForm({ value, onValueChange: setValue });
      }
      await renderFully(<Held />);
      await box().click();
      for (const text of ["1", "12", "1234"]) await compose(text);
      await commit("1234");
      await expect.poll(() => look()).toBe("1,234|");
      expect(sent()).toBe("1234");
    });

    test("an amount that the product does not take goes away once it is complete", async () => {
      render(inForm({ value: 5000, onValueChange: () => {} }));
      await put("5,0|00");
      await compose("1");
      await commit("1");
      await expect.poll(() => [tag().value, sent()]).toEqual(["5,000", "5000"]);
      await compose("１");
      await commit("１");
      await expect.poll(() => [tag().value, sent()]).toEqual(["5,000", "5000"]);
    });

    // Chromium drops the character then, and never says that it is over.
    test.each([
      ["comes as a whole", ["4"]],
      ["is put together again", ["ㅎ", "4"]],
    ])("a reset in the middle of a character, and the next one %s", async (_name, texts) => {
      const onValueChange = vi.fn();
      await renderFully(inForm({ defaultValue: 1200, onValueChange }));
      await put("1,200|");
      await userEvent.keyboard("3");
      await compose("4");
      expect(sent()).toBe("120034");
      form().reset();
      await settle();
      expect([look(), sent()]).toEqual(["1,200|", "1200"]);
      onValueChange.mockClear();
      for (const text of texts.slice(0, -1)) await compose(text);
      await commit(texts.at(-1) as string);
      await expect.poll(() => look()).toBe("12,004|");
      await userEvent.keyboard("78");
      expect([look(), sent()]).toEqual(["1,200,478|", "1200478"]);
      expect(onValueChange.mock.calls.flat()).toEqual([12004, 120047, 1200478]);
    });

    test("undo skips the letters that were only there for a moment", async () => {
      render(inForm());
      await box().click();
      await userEvent.keyboard("12");
      await compose("ㅎ");
      await commit("ㅎ");
      await expect.poll(() => look()).toBe("12|");
      await userEvent.keyboard(UNDO);
      await expect.poll(() => tag().value).toBe("");
      expect(sent()).toBe("");
      for (let press = 0; press < 5; press++) {
        await userEvent.keyboard(REDO);
        await settle();
      }
      expect([tag().value, sent()]).toEqual(["12", "12"]);
    });
  });

  /** The three browsers do the same things in another order. These events are made up. */
  const orders: [string, ("end" | "input")[]][] = [
    ["the last text before the end, as in Chromium and Safari", ["input", "end"]],
    ["the last text after the end, as in Firefox", ["end", "input"]],
  ];
  test.each(orders)("%s", async (_name, order) => {
    const onValueChange = vi.fn();
    render(inForm({ onValueChange, defaultValue: 12 }));
    await put("12|");
    const node = tag();
    const input = (isComposing: boolean) =>
      node.dispatchEvent(
        new InputEvent("input", { bubbles: true, isComposing, inputType: "insertCompositionText" }),
      );
    node.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    setText("12３");
    input(true);
    expect(sent()).toBe("123");
    for (const step of order) {
      if (step === "input") {
        setText("12３４");
        input(order[0] === "input");
      } else node.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    }
    expect(sent()).toBe("1234");
    await expect.poll(() => tag().value).toBe("1,234");
    expect(onValueChange.mock.calls.flat()).toEqual([123, 1234]);
  });

  /** What browsers may still say about a character after a reset took it away. All made up. */
  const leftovers: [string, ("end" | "input")[], string][] = [
    ["nothing", [], "1,200"],
    ["that it is over", ["end"], "1,200"],
    ["that it goes on", ["input", "end"], "12,004"],
    ["that it goes on, but only after the end", ["end", "input"], "12,004"],
    ["that it goes on, without an end", ["input"], "12,004"],
  ];
  for (const isAtOnce of [true, false]) {
    const when = isAtOnce ? "at once" : "later";
    test.each(leftovers)(`after a reset the browser says ${when}: %s`, async (_n, steps, text) => {
      const onValueChange = vi.fn();
      await renderFully(inForm({ defaultValue: 1200, onValueChange }));
      await put("1,200|");
      await userEvent.keyboard("3");
      composeMadeUp("12,003４");
      expect(sent()).toBe("120034");
      onValueChange.mockClear();
      form().reset();
      if (!isAtOnce) await settle();
      for (const step of steps) {
        if (step === "end") {
          tag().dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
          continue;
        }
        const event = {
          inputType: "insertCompositionText",
          isComposing: steps[0] === "input",
          bubbles: true,
        };
        tag().dispatchEvent(new InputEvent("beforeinput", event));
        setText("1,200４");
        tag().dispatchEvent(new InputEvent("input", event));
        expect(sent()).toBe("12004");
      }
      await settle();
      const amount = text.replace(",", "");
      expect([tag().value.replaceAll(",", "").replace("４", "4"), sent()]).toEqual([
        amount,
        amount,
      ]);
      await put(`${tag().value}|`);
      await userEvent.keyboard("7");
      expect([tag().value.replaceAll(",", ""), sent()]).toEqual([`${amount}7`, `${amount}7`]);
      const told = text === "1,200" ? [12007] : [12004, 120047];
      expect(onValueChange.mock.calls.flat()).toEqual(told);
    });
  }

  test("another character right after a reset counts once", async () => {
    await renderFully(inForm({ defaultValue: 1200 }));
    await put("1,200|");
    composeMadeUp("1,200３");
    form().reset();
    composeMadeUp("1,200４");
    await settle();
    expect([tag().value, sent()]).toEqual(["1,200４", "12004"]);
    tag().dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    await settle();
    expect([tag().value, sent()]).toEqual(["12,004", "12004"]);
  });

  test("leaving in the middle of a letter puts the amount right", async () => {
    render(inForm({ defaultValue: 12 }));
    await put("12|");
    tag().dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    setText("12ㅎ");
    tag().dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true }));
    tag().blur();
    expect([tag().value, sent()]).toEqual(["12", "12"]);
  });
});

describe("the product holds the amount", () => {
  test("it changes the text only when it is another amount", async () => {
    function Held() {
      const [value, setValue] = useState<number | null>(null);
      return (
        <>
          {inForm({ currency: "USD", value, onValueChange: setValue })}
          <button onClick={() => setValue(5000)}>Set</button>
          <button onClick={() => setValue(null)}>Clear</button>
          <output>{String(value)}</output>
        </>
      );
    }
    render(<Held />);
    await box().click();
    await userEvent.keyboard("12.");
    expect(look()).toBe("12.|");
    await userEvent.keyboard("0");
    expect(look()).toBe("12.0|");
    await userEvent.keyboard("5");
    await expect.element(page.getByRole("status")).toHaveTextContent("12.05");
    await page.getByRole("button", { name: "Set" }).click();
    await expect.element(box()).toHaveValue("5,000");
    expect(sent()).toBe("5000");
    await page.getByRole("button", { name: "Clear" }).click();
    await expect.element(box()).toHaveValue("");
    expect(sent()).toBe("");
  });

  test("an amount that it does not take goes away, every time", async () => {
    const onValueChange = vi.fn();
    render(inForm({ value: 5000, onValueChange }));
    await put("5,0|00");
    await userEvent.keyboard("1");
    expect([look(), sent()]).toEqual(["5,0|00", "5000"]);
    await userEvent.keyboard("1");
    expect(look()).toBe("5,0|00");
    expect(onValueChange.mock.calls).toEqual([[50100], [50100]]);
  });

  test("another amount than the typed one shows, and is what is sent", async () => {
    function Capped() {
      const [value, setValue] = useState<number | null>(null);
      return inForm({
        value,
        onValueChange: (it) => setValue(it === null ? null : Math.min(it, 100)),
      });
    }
    render(<Capped />);
    await box().click();
    await userEvent.keyboard("99");
    expect(look()).toBe("99|");
    await userEvent.keyboard("9");
    expect([look(), sent()]).toEqual(["100|", "100"]);
  });

  const wrong = [-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 2 ** 53];
  // With and without decimals, because the check for a large amount depends on them.
  test.each(["KRW", "USD"].flatMap((currency) => wrong.map((value) => [value, currency] as const)))(
    "%d is not an amount in %s: the field is empty and says so while developing",
    async (value, currency) => {
      const problems = watchProblems();
      render(inForm({ value, currency }));
      await expect.element(box()).toHaveValue("");
      expect(sent()).toBe("");
      expect(String(problems)).toContain("it cannot show");
    },
  );

  test.each([
    ["more decimals than the currency has", { currency: "USD", value: 12.345 }, "12.35"],
    ["decimals in won", { value: 999.5 }, "1,000"],
    ["the errors of adding numbers", { currency: "USD", value: 0.1 + 0.2 }, "0.30"],
    ["no amount at all", { value: 2 ** 53 }, ""],
  ])("nobody typed: %s leaves the value of the product alone", async (_name, props, text) => {
    const onValueChange = vi.fn();
    watchProblems();
    const field = (more: Props = {}) => inForm({ ...props, ...more, onValueChange });
    render(field());
    await expect.element(box()).toHaveValue(text);
    // Neither when it arrives later, nor when the user only passes through.
    render(field({ value: 1 }));
    await expect.element(box()).toHaveValue("1");
    render(field());
    await expect.element(box()).toHaveValue(text);
    await box().click();
    tag().blur();
    await settle();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(tag().value).toBe(text);
  });

  test("another currency rounds what shows, not the value of the product", async () => {
    const onValueChange = vi.fn();
    render(inForm({ currency: "USD", value: 12.7, onValueChange }));
    await expect.element(box()).toHaveValue("12.70");
    render(inForm({ currency: "KRW", value: 12.7, onValueChange }));
    await expect.element(box()).toHaveValue("13");
    await settle();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test("the errors of adding numbers do not show", async () => {
    render(inForm({ currency: "USD", value: 0.1 + 0.2 }));
    await expect.element(box()).toHaveValue("0.30");
    expect(sent()).toBe("0.3");
  });
});

test("another currency takes away the decimals it does not have, and says so", async () => {
  const onValueChange = vi.fn();
  const field = (currency: string) => inForm({ currency, onValueChange });
  render(field("USD"));
  await box().click();
  await userEvent.keyboard("12.70");
  onValueChange.mockClear();
  render(field("EUR"));
  await expect.element(page.getByText("€")).toBeVisible();
  expect(tag().value).toBe("12.70");
  expect(onValueChange).not.toHaveBeenCalled();
  render(field("KRW"));
  await expect.element(box()).toHaveValue("13");
  expect(sent()).toBe("13");
  expect(onValueChange.mock.calls).toEqual([[13]]);
});

describe("a form", () => {
  test("the text with commas is never sent, and every state is the same for both tags", async () => {
    render(
      <>
        <form id="far" />
        <form id="near">
          <Amount name="plain" defaultValue={1200} />
          <Amount name="far" form="far" defaultValue={1300} />
          <Amount name="disabled" disabled defaultValue={1400} />
          <Amount name="fixed" readOnly defaultValue={1500} />
          <Amount defaultValue={1600} />
          <fieldset disabled>
            <Amount name="in a fieldset" defaultValue={1700} />
          </fieldset>
        </form>
      </>,
    );
    await expect.poll(() => container.querySelectorAll("input[type=text]").length).toBe(6);
    const all = (id: string) => [...new FormData(document.getElementById(id) as HTMLFormElement)];
    expect(all("near")).toEqual([
      ["plain", "1200"],
      ["fixed", "1500"],
    ]);
    expect(all("far")).toEqual([["far", "1300"]]);
  });

  test("read-only: it can have focus, and no key changes it", async () => {
    render(inForm({ readOnly: true, defaultValue: 1200 }));
    await box().click();
    await expect.element(box()).toHaveFocus();
    // Not Backspace: in WebKit that goes back to the page before.
    await userEvent.keyboard("5{Delete}");
    expect([tag().value, sent()]).toEqual(["1,200", "1200"]);
  });

  test("a reset brings back what shows and what is sent, at once", async () => {
    const onValueChange = vi.fn();
    render(inForm({ defaultValue: 1200, onValueChange }));
    await put("1,200|");
    await userEvent.keyboard("34");
    expect(sent()).toBe("120034");
    form().reset();
    expect([tag().value, sent()]).toEqual(["1,200", "1200"]);
    await settle();
    expect([tag().value, sent()]).toEqual(["1,200", "1200"]);
    await put("1,200|");
    onValueChange.mockClear();
    await userEvent.keyboard("5");
    expect([look(), sent()]).toEqual(["12,005|", "12005"]);
    expect(onValueChange.mock.calls).toEqual([[12005]]);
  });

  test("a reset that the product stops changes nothing", async () => {
    render(
      <form onReset={(event) => event.preventDefault()}>
        <Amount name="amount" defaultValue={1200} />
      </form>,
    );
    await put("1,200|");
    await userEvent.keyboard("3");
    form().reset();
    await settle();
    expect([tag().value, sent()]).toEqual(["12,003", "12003"]);
  });

  test("a reset of another form changes nothing, also in the middle of a character", async () => {
    render(
      <>
        <form id="other" />
        <form id="own">
          <Amount name="amount" defaultValue={1200} />
        </form>
      </>,
    );
    const own = () => new FormData(document.getElementById("own") as HTMLFormElement).get("amount");
    await put("1,200|");
    await userEvent.keyboard("3");
    composeMadeUp("12,003ㅎ");
    (document.getElementById("other") as HTMLFormElement).reset();
    await settle();
    expect(own()).toBe("12003");
    tag().dispatchEvent(new CompositionEvent("compositionend", { bubbles: true }));
    await settle();
    expect([look(), own()]).toEqual(["12,003|", "12003"]);
  });

  test("whoever reads the form at an odd moment gets what shows", async () => {
    const read: unknown[] = [];
    const now = () => [tag().value, sent()];
    /** Comes before the amount, so its effect runs before those of the amount. */
    function Before({ children }: { children: number }) {
      useLayoutEffect(() => {
        if (children > 0) read.push(now());
      });
      return null;
    }
    const draft = (count: number) => (
      <form onReset={() => read.push(now())}>
        <Before>{count}</Before>
        <Amount name="amount" defaultValue={1200} />
      </form>
    );
    render(draft(0));
    await put("1,200|");
    await userEvent.keyboard("3");
    flushSync(() => render(draft(1)));
    await settle();
    expect(read.length).toBeGreaterThan(0);
    form().reset();
    expect(new Set(read.map(String))).toEqual(new Set(["12,003,12003"]));
    expect(now()).toEqual(["1,200", "1200"]);
  });

  test("Enter sends a form without a button, and nothing but the amount shows", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    const style = document.head.appendChild(document.createElement("style"));
    // Something a product may well have.
    style.textContent = "input, select, textarea, option { display: block; }";
    try {
      render(<form onSubmit={onSubmit}>{<Amount name="amount" />}</form>);
      await box().click();
      await userEvent.keyboard("5{Enter}");
      expect(onSubmit).toHaveBeenCalledTimes(1);
      const others = [...form().querySelectorAll("select, option")];
      expect(others.map((it) => it.checkVisibility())).toEqual([false, false, false]);
    } finally {
      style.remove();
    }
  });

  test("a reset that the product stops leaves a character that is not complete", async () => {
    await renderFully(
      <form onReset={(event) => event.preventDefault()}>
        <Amount name="amount" defaultValue={1200} />
      </form>,
    );
    await put("1,200|");
    composeMadeUp("1,200３ㅎ");
    form().reset();
    await settle();
    expect([tag().value, sent()]).toEqual(["1,200３ㅎ", "1200"]);
    composeMadeUp("1,200３");
    form().reset();
    await settle();
    expect([tag().value, sent()]).toEqual(["1,200３", "12003"]);
  });

  test("whatever comes right after a reset finds the first amount", async () => {
    const field = (count = 0) => (
      <form data-count={count}>
        <Amount name="amount" defaultValue={1200} />
      </form>
    );
    render(field());
    await settle();
    await put("1,200|");
    await userEvent.keyboard("34");
    form().reset();
    change("insertText", "1,2009|", { data: "9", cancelable: true });
    expect([look(), sent()]).toEqual(["12,009|", "12009"]);
    await settle();
    expect([look(), sent()]).toEqual(["12,009|", "12009"]);

    // The product draws before the field hears that the text is another one.
    composeMadeUp("12,009３");
    expect(sent()).toBe("120093");
    form().reset();
    flushSync(() => render(field(1)));
    expect([tag().value, sent()]).toEqual(["1,200", "1200"]);
    await settle();
    expect([tag().value, sent()]).toEqual(["1,200", "1200"]);
  });

  test.each<[string, string, () => Promise<void>, () => Promise<void>]>([
    [
      "pasted",
      "12.5",
      async () => {
        await paste("12.5");
        tag().blur();
      },
      () => paste("12.5"),
    ],
    ["typed", "5", () => userEvent.keyboard("5."), () => userEvent.keyboard("5")],
  ])(
    "the same amount again after a reset is told, also if the product never draws: %s",
    async (_name, amount, first, again) => {
      const onValueChange = vi.fn();
      await renderFully(inForm({ currency: "USD", onValueChange }));
      await box().click();
      await first();
      await settle();
      expect(onValueChange).toHaveBeenLastCalledWith(Number(amount));
      form().reset();
      await settle();
      expect([tag().value, sent()]).toEqual(["", ""]);
      onValueChange.mockClear();
      await put("|");
      await again();
      await settle();
      expect([tag().value, sent()]).toEqual([amount, amount]);
      expect(onValueChange.mock.calls).toEqual([[Number(amount)]]);
    },
  );

  // More orders, and the other components: save-again.browser.test.tsx.
  test.each(["onSubmit", "action"])(
    "saved with the button and emptied by the product, by %s: the same is pasted and saved again",
    async (by) => {
      const saved = vi.fn();
      function Page() {
        const [value, setValue] = useState<number | null>(null);
        const save = (data: FormData) => {
          saved(data.get("amount"), tag().value, value);
          setValue(null);
        };
        const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          save(new FormData(event.currentTarget));
          event.currentTarget.reset();
        };
        return (
          <form {...(by === "action" ? { action: save } : { onSubmit })}>
            <Field label="Amount">
              <AmountField name="amount" required min={1} value={value} onValueChange={setValue} />
            </Field>
            <button>Save</button>
          </form>
        );
      }
      render(<Page />);
      for (const times of [1, 2, 3]) {
        await put("|");
        await paste("8500");
        await expect.element(box()).toHaveValue("8,500");
        await page.getByRole("button", { name: "Save" }).click();
        await settle();
        expect(saved.mock.calls).toEqual(Array(times).fill(["8500", "8,500", 8500]));
        expect([tag().value, sent()]).toEqual(["", ""]);
      }
    },
  );

  test("a product that resets the form before the field hears of a deleted word", async () => {
    let isArmed = false;
    const onInputCapture = () => {
      if (isArmed) form().reset();
      isArmed = false;
    };
    render(inForm({ defaultValue: 1200, onInputCapture }));
    await put("1,200|");
    await userEvent.keyboard("34");
    isArmed = true;
    await userEvent.keyboard(wordKey("Backspace"));
    await settle();
    expect(isArmed).toBe(false);
    expect([tag().value, sent()]).toEqual(["1,200", "1200"]);
  });

  test("a product that draws while it hears of the reset", async () => {
    function Page() {
      const [count, setCount] = useState(0);
      return (
        <form onReset={() => flushSync(() => setCount(count + 1))}>
          <Amount name="amount" defaultValue={1200} />
          <button type="reset">Reset</button>
          <output>{count}</output>
        </form>
      );
    }
    render(<Page />);
    await settle();
    await put("1,200|");
    await userEvent.keyboard("34");
    await page.getByRole("button", { name: "Reset" }).click();
    await expect.element(page.getByRole("status")).toHaveTextContent("1");
    expect([tag().value, sent()]).toEqual(["1,200", "1200"]);
    await put("1,200|");
    await userEvent.keyboard("5");
    expect([look(), sent()]).toEqual(["12,005|", "12005"]);
  });

  test("a reset leaves an amount that the product holds", async () => {
    function Held() {
      const [value, setValue] = useState<number | null>(1200);
      return inForm({ value, onValueChange: setValue });
    }
    render(<Held />);
    await put("1,200|");
    await userEvent.keyboard("3");
    form().reset();
    await settle();
    expect([tag().value, sent()]).toEqual(["12,003", "12003"]);
  });

  test("after an action, the amount that the server gave back shows and is sent", async () => {
    const got: unknown[] = [];
    function Saved() {
      const [answer, action] = useActionState(
        async (_before: { amount: number | null; error?: string }, data: FormData) => {
          got.push(data.get("amount"));
          return data.get("amount") === "13" ? { amount: 13, error: "Not 13." } : { amount: null };
        },
        { amount: null },
      );
      return (
        <form action={action}>
          <Field label="Amount" error={answer.error}>
            <AmountField name="amount" defaultValue={answer.amount} />
          </Field>
          <Button type="submit">Save</Button>
        </form>
      );
    }
    render(<Saved />);
    await box().click();
    await userEvent.keyboard("13{Enter}");
    await expect.element(page.getByText("Not 13.")).toBeVisible();
    await settle();
    expect([tag().value, sent()]).toEqual(["13", "13"]);
    await put("13|");
    await userEvent.keyboard("00");
    await expect.element(page.getByText("Not 13.")).not.toBeInTheDocument();
    await userEvent.keyboard("{Enter}");
    await expect.poll(() => got).toEqual(["13", "1300"]);
    await expect.element(box()).toHaveValue("");
    await settle();
    expect(sent()).toBe("");
  });

  test("Enter sends it, but not in the middle of a character", async () => {
    const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Amount name="amount" />
        <button>Save</button>
      </form>,
    );
    await box().click();
    const listener = (event: KeyboardEvent) =>
      Object.defineProperty(event, "keyCode", { get: () => 229 });
    window.addEventListener("keydown", listener, true);
    await userEvent.keyboard("{Enter}");
    window.removeEventListener("keydown", listener, true);
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

/**
 * The first of several steps, which React hides and draws no effects of. Next to the amount is a
 * field for text with the same digits: what is right for one is right for the other.
 */
describe("a step that is hidden", () => {
  type Mode = "visible" | "hidden";
  const input = (name: string) =>
    container.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
  const shown = () => input("Amount").value;
  /** What the form sends, and what the field for text says about it. */
  const entries = () => [...new FormData(form()).values()].map(String);
  const both = (amount: string) => [amount, amount];
  const fields = (props: Props = {}, plain: ComponentProps<typeof TextField> = {}) => (
    <>
      <Amount name="amount" defaultValue={1200} {...props} />
      <TextField aria-label="Plain" name="plain" defaultValue="1200" {...plain} />
    </>
  );
  const steps = (
    mode: Mode,
    children: ReactNode,
    action?: (data: FormData) => void | Promise<void>,
  ) => (
    <form action={action}>
      <Activity mode={mode}>{children}</Activity>
      <button>Save</button>
    </form>
  );
  const isHidden = () => expect.poll(() => input("Amount").checkVisibility()).toBe(false);
  const isShown = () => expect.poll(() => input("Amount").checkVisibility()).toBe(true);
  async function type(text: string): Promise<void> {
    for (const name of ["Plain", "Amount"]) {
      const node = input(name);
      node.focus();
      node.setSelectionRange(node.value.length, node.value.length);
      await userEvent.keyboard(text);
    }
  }

  // Whoever writes the steps in one component draws the fields again with every step. React does
  // that later than the rest of the page, so this waits.
  for (const draws of [true, false]) {
    describe(draws ? "and drawn again" : "and not drawn again", () => {
      const onValueChange = vi.fn();
      afterEach(() => onValueChange.mockClear());
      const make = () => {
        const first = fields({ onValueChange });
        return () => (draws ? fields({ onValueChange }) : first);
      };

      test("it is sent as it was typed, and after that it is empty like the rest", async () => {
        const got: string[][] = [];
        const save = (data: FormData) => void got.push([...data.values()].map(String));
        const first = make();
        render(steps("visible", first(), save));
        await isShown();
        await type("34");
        expect(entries()).toEqual(both("120034"));
        render(steps("hidden", first(), save));
        await isHidden();
        await settle();
        for (let count = 1; count <= 2; count++) {
          await page.getByRole("button", { name: "Save" }).click();
          await expect.poll(() => got.length).toBe(count);
          await settle();
        }
        expect(got).toEqual([both("120034"), both("1200")]);
        expect([shown(), entries()]).toEqual(["1,200", both("1200")]);
        onValueChange.mockClear();
        render(steps("visible", first(), save));
        await isShown();
        expect([shown(), entries()]).toEqual(["1,200", both("1200")]);
        await type("5");
        expect([look(), entries()]).toEqual(["12,005|", both("12005")]);
        expect(onValueChange.mock.calls).toEqual([[12005]]);
      });

      test("a reset empties it at once", async () => {
        const first = make();
        render(steps("visible", first()));
        await isShown();
        await type("34");
        render(steps("hidden", first()));
        await isHidden();
        await settle();
        expect([shown(), entries()]).toEqual(["120,034", both("120034")]);
        form().reset();
        expect([shown(), entries()]).toEqual(["1,200", both("1200")]);
        render(steps("visible", first()));
        await isShown();
        await settle();
        expect([shown(), entries()]).toEqual(["1,200", both("1200")]);
        // The last amount that was told is the same one, but in between there was another.
        await type("34");
        expect(onValueChange.mock.calls).toEqual([[12003], [120034], [12003], [120034]]);
      });

      test("back again, the user can go on", async () => {
        const first = make();
        render(steps("visible", first()));
        await isShown();
        await type("34");
        render(steps("hidden", first()));
        await isHidden();
        await settle();
        onValueChange.mockClear();
        render(steps("visible", first()));
        await isShown();
        expect([shown(), entries()]).toEqual(["120,034", both("120034")]);
        expect(onValueChange).not.toHaveBeenCalled();
        await type("5");
        expect([look(), entries()]).toEqual(["1,200,345|", both("1200345")]);
        expect(onValueChange.mock.calls).toEqual([[1200345]]);
      });
    });
  }

  test("the product holds the amount, and changes it in the meantime", async () => {
    const heard: unknown[] = [];
    let set: (amount: number) => void = () => {};
    function Held({ mode }: { mode: Mode }) {
      const [value, setValue] = useState<number | null>(1200);
      set = (it) => flushSync(() => setValue(it));
      const onValueChange = (it: number | null) => {
        heard.push(it);
        setValue(it);
      };
      return steps(
        mode,
        fields(
          { value, onValueChange, defaultValue: undefined },
          {
            value: String(value ?? ""),
            defaultValue: undefined,
            onChange: () => {},
          },
        ),
      );
    }
    render(<Held mode="visible" />);
    await isShown();
    await put("1,200|");
    await userEvent.keyboard("34");
    render(<Held mode="hidden" />);
    await isHidden();
    await settle();
    expect(entries()).toEqual(both("120034"));
    set(5000);
    await settle();
    expect(entries()).toEqual(both("5000"));
    form().reset();
    await settle();
    expect(entries()).toEqual(both("5000"));
    render(<Held mode="visible" />);
    await isShown();
    await settle();
    expect([shown(), entries()]).toEqual(["5,000", both("5000")]);
    expect(heard).toEqual([12003, 120034]);
  });

  test("another currency in the meantime rounds the amount once it shows again", async () => {
    const onValueChange = vi.fn();
    const first = (currency: string) =>
      fields({ currency, defaultValue: undefined, onValueChange });
    render(steps("visible", first("USD")));
    await isShown();
    await settle();
    await put("|");
    await userEvent.keyboard("12.70");
    render(steps("hidden", first("USD")));
    await isHidden();
    render(steps("hidden", first("KRW")));
    await settle();
    expect([shown(), entries()[0]]).toEqual(["12.70", "12.7"]);
    onValueChange.mockClear();
    render(steps("visible", first("KRW")));
    await isShown();
    await settle();
    expect([shown(), entries()[0]]).toEqual(["13", "13"]);
    expect(onValueChange.mock.calls).toEqual([[13]]);
  });

  test("a step that nobody has seen yet sends its first amount, also when that changes", async () => {
    const onValueChange = vi.fn();
    const held = (mode: Mode, value: number) =>
      steps(
        mode,
        fields(
          { value, onValueChange, defaultValue: undefined },
          { value: String(value), defaultValue: undefined, onChange: () => {} },
        ),
      );
    render(held("hidden", 1200));
    await settle();
    expect(entries()).toEqual(both("1200"));
    render(held("hidden", 5000));
    await settle();
    expect(entries()).toEqual(both("5000"));
    render(held("visible", 5000));
    await isShown();
    await settle();
    expect([shown(), entries()]).toEqual(["5,000", both("5000")]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test.each([
    ["there was none", null],
    ["there was one", 1200],
  ])("another `defaultValue`, and nobody has typed: %s", async (_name, defaultValue) => {
    const first = (amount: number | null) =>
      fields({ defaultValue: amount }, { defaultValue: String(amount ?? "") });
    render(steps("visible", first(defaultValue)));
    await isShown();
    render(steps("hidden", first(defaultValue)));
    await isHidden();
    render(steps("hidden", first(7000)));
    await settle();
    expect(shown().replace(",", "")).toBe(entries()[0]);
    expect(entries()[0]).toBe(entries()[1]);
  });

  test("another `defaultValue` after a reset, in a step that is hidden by then", async () => {
    const first = (amount: number) =>
      fields({ defaultValue: amount }, { defaultValue: String(amount) });
    render(steps("visible", first(1200)));
    await isShown();
    await type("34");
    form().reset();
    await settle();
    render(steps("hidden", first(1200)));
    await isHidden();
    render(steps("hidden", first(7000)));
    await expect.poll(shown).toBe("7,000");
    expect(entries()).toEqual(both("7000"));
  });

  test("the same in a page of the server", async () => {
    const first = (amount: number) =>
      fields({ defaultValue: amount }, { defaultValue: String(amount) });
    let go: (mode: Mode, amount: number) => void = () => {};
    function Page() {
      const [[mode, amount], set] = useState<[Mode, number]>(["visible", 1200]);
      go = (...next) => set(next);
      return steps(mode, first(amount));
    }
    expect(await hydrateFully(renderToString(<Page />), <Page />)).toEqual([]);
    await settle();
    go("hidden", 1200);
    await isHidden();
    go("hidden", 7000);
    await settle();
    expect([shown(), entries()]).toEqual(["7,000", both("7000")]);
    form().reset();
    expect([shown(), entries()]).toEqual(["7,000", both("7000")]);
  });

  test.each<[string, () => void]>([
    ["a word that is gone", () => change("deleteWordBackward", "12,345,|67", { cancelable: true })],
    ["a character that is not complete", () => composeMadeUp("1234567")],
  ])("it is hidden before %s is put right", async (_name, act) => {
    const heard: unknown[] = [];
    const first = () => fields({ defaultValue: 12345867, onValueChange: (it) => heard.push(it) });
    render(steps("visible", first()));
    await isShown();
    await put("12,345,8|67");
    window.addEventListener(
      "input",
      () => queueMicrotask(() => flushSync(() => render(steps("hidden", first())))),
      { capture: true, once: true },
    );
    act();
    await isHidden();
    await settle();
    expect([shown(), entries()[0], heard]).toEqual(["1,234,567", "1234567", [1234567]]);
    render(steps("visible", first()));
    await isShown();
    await settle();
    expect([shown(), entries()[0], heard]).toEqual(["1,234,567", "1234567", [1234567]]);
    await put("1,234,567|");
    await userEvent.keyboard("8");
    expect([look(), entries()[0], heard.at(-1)]).toEqual(["12,345,678|", "12345678", 12345678]);
  });

  test("it is reset and hidden in the same moment, with an unfinished amount in it", async () => {
    render(steps("visible", fields()));
    await isShown();
    await settle();
    await put("1|,200");
    await userEvent.keyboard("{Backspace}");
    expect(shown()).toBe("200");
    await put("2|00");
    await userEvent.keyboard("{Backspace}");
    expect(shown()).toBe("00");
    form().reset();
    flushSync(() => render(steps("hidden", fields())));
    expect([shown(), entries()]).toEqual(["1,200", both("1200")]);
    await settle();
    expect([shown(), entries()]).toEqual(["1,200", both("1200")]);
  });

  test("nothing listens any more, neither while it is hidden nor once it is gone", async () => {
    type Listening = [string, EventListener, AddEventListenerOptions?];
    const listening = new Set<unknown>();
    const stop = (listener: unknown) => () => listening.delete(listener);
    const { addEventListener, removeEventListener } = document;
    vi.spyOn(document, "addEventListener").mockImplementation((...args) => {
      if (args[0] === "reset") {
        listening.add(args[1]);
        (args as Listening)[2]?.signal?.addEventListener("abort", stop(args[1]));
      }
      addEventListener.apply(document, args as Listening);
    });
    vi.spyOn(document, "removeEventListener").mockImplementation((...args) => {
      if (args[0] === "reset") listening.delete(args[1]);
      removeEventListener.apply(document, args);
    });
    render(steps("visible", fields()));
    await isShown();
    expect(listening.size).toBe(1);
    render(steps("hidden", fields()));
    await isHidden();
    await settle();
    expect(listening.size).toBe(0);
    render(steps("hidden", null));
    await expect.poll(() => input("Amount")).toBe(null);
    await settle();
    expect(listening.size).toBe(0);
  });
});

describe("in a shadow root", () => {
  test("a reset brings back what is sent", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const shadow = host.attachShadow({ mode: "open" });
    const root = createRoot(shadow);
    try {
      const onValueChange = vi.fn();
      root.render(inForm({ defaultValue: 1200, onValueChange }));
      await expect.poll(() => shadow.querySelector("input")).not.toBe(null);
      const own = shadow.querySelector("form") as HTMLFormElement;
      const node = shadow.querySelector("input") as HTMLInputElement;
      const now = () => [node.value, new FormData(own).get("amount")];
      node.focus();
      node.setSelectionRange(5, 5);
      await userEvent.keyboard("34");
      expect(now()).toEqual(["120,034", "120034"]);
      own.reset();
      expect(now()).toEqual(["1,200", "1200"]);
      await settle();
      expect(now()).toEqual(["1,200", "1200"]);
      node.setSelectionRange(5, 5);
      await userEvent.keyboard("34");
      expect(now()).toEqual(["120,034", "120034"]);
      expect(onValueChange.mock.calls).toEqual([[12003], [120034], [12003], [120034]]);
    } finally {
      root.unmount();
      host.remove();
    }
  });
});

describe("what is wrong", () => {
  const onSubmit = vi.fn((event: { preventDefault(): void }) => event.preventDefault());
  const errorOf = () => container.querySelector("[id$=-error]")?.textContent ?? "";
  const checked = (props: Props) => (
    <form onSubmit={onSubmit}>
      <Field label="Amount">
        <AmountField name="amount" {...props} />
      </Field>
      <button>Save</button>
    </form>
  );
  afterEach(() => onSubmit.mockClear());

  test("`min` and `max` show when the form is sent, and change nothing before", async () => {
    render(checked({ min: 1000, max: 50000 }));
    await box().click();
    await userEvent.keyboard("500");
    tag().blur();
    await settle();
    expect([tag().value, errorOf()]).toEqual(["500", ""]);
    await box().click();
    await userEvent.keyboard("{Enter}");
    await expect.poll(errorOf).toContain("1000");
    expect(onSubmit).not.toHaveBeenCalled();
    await expect.element(box()).toHaveFocus();
    await expect.element(box()).toHaveAttribute("aria-invalid", "true");
    await expectAccessible(container);
    await put("500|");
    await userEvent.keyboard("00");
    await expect.poll(errorOf).toBe("");
    await userEvent.keyboard("0{Enter}");
    await expect.poll(errorOf).toContain("50000");
    await userEvent.keyboard("{Backspace}{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test("`min` and `max` themselves are fine, and the next amount is not", async () => {
    // With its own words: those of the browser are empty for an amount that is fine.
    const errorMessages = { rangeUnderflow: "Too little.", rangeOverflow: "Too much." };
    render(checked({ min: 1000, max: 5000, defaultValue: 1000, errorMessages }));
    for (const [text, isFine] of [
      ["1000", true],
      ["999", false],
      ["5000", true],
      ["5001", false],
    ] as const) {
      onSubmit.mockClear();
      await box().click();
      await userEvent.clear(box());
      await userEvent.keyboard(`${text}{Enter}`);
      await settle();
      expect([text, onSubmit.mock.calls.length, errorOf() === ""]).toEqual([
        text,
        isFine ? 1 : 0,
        isFine,
      ]);
    }
  });

  test("the product replaces every message, and its own check comes last", async () => {
    render(
      checked({
        required: true,
        min: 1000,
        max: 50000,
        errorMessages: {
          valueMissing: "Enter an amount.",
          rangeUnderflow: "At least 1,000.",
          rangeOverflow: "At most 50,000.",
        },
        validate: (it) => (it !== null && it % 10 ? "No single won." : undefined),
      }),
    );
    await box().click();
    for (const [keys, error] of [
      ["", "Enter an amount."],
      ["5", "At least 1,000."],
      ["00001", "At most 50,000."],
      ["{Backspace}{Backspace}{Backspace}{Backspace}{Backspace}001", "No single won."],
    ] as const) {
      await userEvent.keyboard(`${keys}{Enter}`);
      await expect.poll(errorOf).toBe(error);
    }
    await userEvent.keyboard("{Backspace}0{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["the field holds the amount", {}],
    ["the product does", { value: 50, onValueChange: () => {} }],
  ])("after Enter in the field, screen readers hear the error once: %s", async (_name, props) => {
    const heard = () =>
      [...(document.querySelector("[data-tide-announcer]")?.children ?? [])].map(
        (it) => it.textContent,
      );
    const errorMessages = { rangeUnderflow: "At least 100." };
    render(checked({ min: 100, defaultValue: 50, errorMessages, ...props }));
    await put("50|");
    await userEvent.keyboard("{Enter}");
    await expect.poll(heard).toEqual(["At least 100."]);
    await settle();
    expect(heard()).toEqual(["At least 100."]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("it is taken back once the amount is fine", async () => {
    const heard = () => document.querySelector("[data-tide-announcer]")?.textContent;
    render(checked({ min: 100, errorMessages: { rangeUnderflow: "At least 100." } }));
    await box().click();
    await userEvent.keyboard("50{Enter}");
    await expect.poll(heard).toBe("At least 100.");
    await userEvent.keyboard("0");
    await expect.poll(errorOf).toBe("");
    expect(heard()).toBe("");
  });

  test("a `validate` that throws keeps the form from being sent", async () => {
    const bug = new Error("A bug of the product.");
    const thrown: unknown[] = [];
    const note = (event: ErrorEvent) => {
      // Vitest would count it as an error of the test.
      event.preventDefault();
      event.stopImmediatePropagation();
      thrown.push(event.error);
    };
    window.addEventListener("error", note, true);
    try {
      const validate = (amount: number | null) => {
        if (amount === 13) throw bug;
        return undefined;
      };
      render(checked({ defaultValue: 13, validate }));
      const save = page.getByRole("button", { name: "Save" });
      await save.click();
      await settle();
      expect(onSubmit).not.toHaveBeenCalled();
      expect(thrown).toEqual([bug]);
      await put("13|");
      await userEvent.keyboard("0");
      await save.click();
      expect(onSubmit).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("error", note, true);
    }
  });

  test("an empty field is fine unless it is required, and 0 is an amount", async () => {
    render(checked({ min: 0 }));
    await box().click();
    await userEvent.keyboard("{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
    render(checked({ required: true }));
    await expect.element(box()).toBeRequired();
    await userEvent.keyboard("{Enter}");
    await expect.poll(errorOf).not.toBe("");
    await userEvent.keyboard("0{Enter}");
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});

describe("in a field", () => {
  test("it says when it is required, and its label is as pale as a disabled amount", async () => {
    const field = (props: Props, isOff = false) => (
      <fieldset disabled={isOff}>
        <Field label="Amount">
          <AmountField name="amount" {...props} />
        </Field>
      </fieldset>
    );
    const colorOf = () => getComputedStyle(page.getByText("Amount").element()).color;
    const sign = page.getByText("Required");
    render(field({}));
    await expect.element(box()).toBeVisible();
    await expect.element(sign).not.toBeVisible();
    const normal = colorOf();
    render(field({ required: true }));
    await expect.element(sign).toBeVisible();
    expect(colorOf()).toBe(normal);
    render(field({ disabled: true }));
    await expect.element(sign).not.toBeVisible();
    await expect.poll(colorOf).not.toBe(normal);
    const pale = colorOf();
    render(field({}));
    await expect.poll(colorOf).toBe(normal);
    render(field({}, true));
    await expect.poll(colorOf).toBe(pale);
  });

  test("screen readers hear the name, the currency and the rest", async () => {
    const field = (props: Props) => (
      <Field label="Amount" description="As on the receipt." error="Too much.">
        <AmountField {...props} />
      </Field>
    );
    render(<MessagesProvider messages={koMessages}>{field({ required: true })}</MessagesProvider>);
    await expect.element(box()).toHaveAccessibleName("Amount");
    await expect.element(box()).toHaveAccessibleDescription("원 As on the receipt. Too much.");
    await expect.element(box()).toBeRequired();
    expect(page.getByRole("spinbutton").elements()).toEqual([]);
    render(field({ currency: "USD" }));
    await expect.element(box()).toHaveAccessibleDescription("USD As on the receipt. Too much.");
    render(field({ currency: "USD", currencyLabel: "달러" }));
    await expect.element(box()).toHaveAccessibleDescription("달러 As on the receipt. Too much.");
  });

  test("the label and a press on the unit move focus to it", async () => {
    render(
      <Field label="Amount">
        <AmountField />
      </Field>,
    );
    await page.getByText("Amount").click();
    await expect.element(box()).toHaveFocus();
    tag().blur();
    const unit = page.getByText("₩").first().element().getBoundingClientRect();
    expect(document.elementFromPoint(unit.x + unit.width / 2, unit.y + unit.height / 2)).toBe(
      tag(),
    );
  });

  test.each([
    ["KRW", "₩"],
    ["USD", "$"],
    ["TWD", "NT$"],
    ["CHF", "CHF"],
    ["nonsense", "NONSENSE"],
  ])("%s shows as %s", async (currency, symbol) => {
    render(<Amount currency={currency} />);
    await expect.element(page.getByText(symbol).first()).toBeVisible();
  });

  test.each(["light", "dark"])("axe finds nothing in any state, %s", async (theme) => {
    document.documentElement.dataset.theme = theme;
    render(<AmountFields />);
    await expect.element(box("invalid")).toBeVisible();
    await expectAccessible(container);
  });
});

test("the keyboard has digits only, or digits and a point", async () => {
  render(
    <>
      <Amount />
      <Amount aria-label="Dollars" currency="USD" />
    </>,
  );
  await expect.element(box()).toHaveAttribute("inputmode", "numeric");
  await expect.element(box("Dollars")).toHaveAttribute("inputmode", "decimal");
  await expect.element(box()).toHaveAttribute("type", "text");
});

test("the keys of a field for numbers and the wheel do nothing to the amount", async () => {
  render(<Amount defaultValue={1200} />);
  await put("1,200|");
  await userEvent.keyboard("{ArrowUp}{ArrowDown}{PageUp}{PageDown}");
  tag().dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
  expect(tag().value).toBe("1,200");
});

test("HTML attributes and `ref` reach the tag, `className` the outermost one", async () => {
  const ref = createRef<HTMLInputElement>();
  render(
    <Amount
      ref={ref}
      name="amount"
      className="mine"
      style={{ marginTop: 7 }}
      placeholder="0"
      enterKeyHint="next"
      data-testid="own"
    />,
  );
  await expect.element(box()).toHaveAttribute("enterkeyhint", "next");
  await expect.element(box()).toHaveAttribute("data-testid", "own");
  await expect.element(box()).toHaveAttribute("placeholder", "0");
  await expect.element(box()).not.toHaveAttribute("name");
  expect(ref.current).toBe(tag());
  const outermost = container.firstElementChild as HTMLElement;
  expect(outermost.classList.contains("mine")).toBe(true);
  expect(outermost.style.marginTop).toBe("7px");
  render(<Amount hidden />);
  await expect.poll(() => container.querySelector("input")?.checkVisibility()).toBe(false);
});

describe("the look", () => {
  const styleOf = (element: Element) => getComputedStyle(element);
  const root = () => tag().parentElement as HTMLElement;

  test("it has the size of the design", async () => {
    render(
      <div style={{ width: 318 }}>
        <Amount defaultValue={18500} />
      </div>,
    );
    await expect.element(box()).toBeVisible();
    const { fontSize, fontWeight, fontVariantNumeric, textAlign, borderRadius } = styleOf(tag());
    expect({ fontSize, fontWeight, fontVariantNumeric, textAlign, borderRadius }).toEqual({
      fontSize: "36px",
      fontWeight: "700",
      fontVariantNumeric: "tabular-nums",
      textAlign: "end",
      borderRadius: "18px",
    });
    expect(root().getBoundingClientRect().height).toBeCloseTo(84, 0);
    expect(tag().getBoundingClientRect().height).toBeCloseTo(84, 0);
  });

  // The screen, less the edge of the page and the inside of the card on both sides.
  test.each([
    ["Pretendard", undefined],
    ["the font of the system", "system-ui"],
    ["a wide font", "Verdana, 'DejaVu Sans', sans-serif"],
  ])("12,345,678원 fits into a card on a screen of 320px, in %s", async (_name, family) => {
    if (family) document.documentElement.style.setProperty("--tide-font-family", family);
    render(
      <MessagesProvider messages={koMessages}>
        <div style={{ width: 320 - 2 * 16 - 2 * 20 }}>
          <Amount defaultValue={12345678} />
        </div>
      </MessagesProvider>,
    );
    await expect.element(box()).toBeVisible();
    await document.fonts.load('700 36px "Pretendard Variable"', "12,345,678원");
    await document.fonts.ready;
    const style = styleOf(tag());
    const probe = container.appendChild(document.createElement("span"));
    // One by one: `font` is empty as soon as something else than it can say is set.
    const { fontFamily, fontSize, fontWeight, fontVariantNumeric } = style;
    Object.assign(probe.style, { fontFamily, fontSize, fontWeight, fontVariantNumeric });
    probe.style.whiteSpace = "nowrap";
    probe.textContent = "12,345,678";
    const needed = probe.getBoundingClientRect().width;
    // Ten letters in bold: less would mean that something else was measured.
    expect(needed).toBeGreaterThan(5 * Number.parseFloat(fontSize));
    const around = [
      style.paddingLeft,
      style.paddingRight,
      style.borderLeftWidth,
      style.borderRightWidth,
    ];
    const inside = around.reduce((left, it) => left - Number.parseFloat(it), 248);
    const unit = page.getByText("원").first().element().getBoundingClientRect();
    const edge = tag().getBoundingClientRect().right;
    expect(tag().getBoundingClientRect().width).toBe(248);
    expect(tag().scrollWidth).toBeLessThanOrEqual(tag().clientWidth);
    expect(needed).toBeLessThanOrEqual(inside);
    // The unit neither leaves the box nor lies on the digits.
    expect(edge - unit.right).toBeCloseTo(16, 0);
    expect(unit.left).toBeGreaterThan(edge - Number.parseFloat(style.paddingRight));
  });

  test("an error moves neither the amount nor the edges of the box", async () => {
    const field = (error?: string) => (
      <Field label="Amount" error={error}>
        <AmountField defaultValue={18500} />
      </Field>
    );
    render(field());
    await expect.element(box()).toBeVisible();
    const measure = () => {
      const { paddingRight, borderRightWidth, paddingTop, borderTopWidth } = styleOf(tag());
      return [
        tag().getBoundingClientRect().height,
        Number.parseFloat(paddingRight) + Number.parseFloat(borderRightWidth),
        Number.parseFloat(paddingTop) + Number.parseFloat(borderTopWidth),
      ];
    };
    const before = measure();
    const thin = Number.parseFloat(styleOf(tag()).borderTopWidth);
    render(field("Too much."));
    await expect.element(box()).toHaveAttribute("data-invalid");
    expect(measure()).toEqual(before);
    expect(Number.parseFloat(styleOf(tag()).borderTopWidth)).toBeGreaterThan(thin);
  });

  test("where the box is as wide as what is in it, it is still wide enough", async () => {
    render(
      <div style={{ display: "flex" }}>
        <div>
          <Amount defaultValue={12345678} />
        </div>
      </div>,
    );
    await expect.element(box()).toBeVisible();
    expect(root().getBoundingClientRect().width).toBeGreaterThanOrEqual(240);
  });

  test("the text is never smaller than 16px, or Safari on an iPhone zooms in", async () => {
    document.documentElement.style.fontSize = "30%";
    render(<Amount />);
    await expect.element(box()).toBeVisible();
    expect(Number.parseFloat(styleOf(tag()).fontSize)).toBe(16);
  });
});

describe("HTML of the server", () => {
  test("it is complete, has no inline styles, and hydrates", async () => {
    const html = await commands.renderOnServer("amounts");
    expect(html).not.toMatch(/<[^>]+\sstyle=|<style/);
    container.innerHTML = html;
    await expect.element(box("금액")).toHaveValue("12,000");
    await expect.element(box("금액")).toHaveAccessibleDescription("원");
    expect([...new FormData(form())]).toEqual([
      ["amount", "12000"],
      ["trip", "12.5"],
      ["empty", ""],
    ]);
    const problems = await hydrateFully(html, <AmountsFromServer />);
    await expect.element(box("금액")).not.toHaveAttribute("pattern");
    await expect.element(box("금액")).not.toHaveAttribute("required");
    expect(problems).toEqual([]);
  });

  test.each([
    ["the unit", ">원<", ">₩<"],
    ["an attribute", 'name="amount"', 'name="other"'],
  ])("the check above does notice a mismatch in %s", async (_name, from, to) => {
    const html = await commands.renderOnServer("amounts");
    expect(html).toContain(from);
    expect(await hydrateFully(html.replace(from, to), <AmountsFromServer />)).not.toEqual([]);
  });

  test("before React is there, the browser does not send an amount that is not the one that shows", async () => {
    container.innerHTML = await commands.renderOnServer("amounts");
    const isSendable = () => form().checkValidity();
    expect(isSendable()).toBe(true);
    for (const [name, text] of [
      ["금액", "15,000"],
      ["금액", ""],
      ["여행", "12.75"],
      ["여행", "12750"],
      ["빈칸", "5"],
    ] as const) {
      const before = tag(name).value;
      await box(name).fill(text);
      expect(isSendable(), `${name}: ${text}`).toBe(false);
      await box(name).fill(before);
      expect(isSendable()).toBe(true);
    }
  });

  // After going back, Safari looks for what was sent before, and then chooses nothing at all.
  test("every amount is in the form, whatever the browser remembers of the page", async () => {
    const html = await commands.renderOnServer("amounts");
    container.innerHTML = html;
    for (const select of container.querySelectorAll("select")) select.selectedIndex = -1;
    expect([...new FormData(form())]).toEqual([]);
    hydrate(undefined, <AmountsFromServer />);
    await expect.element(box("금액")).not.toHaveAttribute("pattern");
    expect([...new FormData(form())]).toEqual([
      ["amount", "12000"],
      ["trip", "12.5"],
      ["empty", ""],
    ]);
  });

  test("what was typed before React is there stays, gets its commas, and is sent", async () => {
    container.innerHTML = await commands.renderOnServer("amounts");
    await put("12,000|", "금액");
    await userEvent.keyboard("00");
    await box("여행").fill("1.234,56");
    await box("빈칸").fill("7000원");
    await box("직접").fill("1,5,00");
    const values: unknown[] = [];
    const problems = hydrate(undefined, <AmountsFromServer onValue={(it) => values.push(it)} />);
    await expect.element(box("금액")).toHaveValue("1,200,000");
    // Nobody can say which amount this is, so the one from before is back.
    await expect.element(box("여행")).toHaveValue("12.50");
    await expect.element(box("빈칸")).toHaveValue("7,000");
    await expect.element(box("직접")).toHaveValue("1,500");
    expect(new Set(values)).toEqual(new Set([1500]));
    expect([...new FormData(form())]).toEqual([
      ["amount", "1200000"],
      ["trip", "12.5"],
      ["empty", "7000"],
    ]);
    expect(form().checkValidity()).toBe(true);
    expect(problems).toEqual([]);
  });
});

test("a field for text next to it is not touched", async () => {
  render(
    <>
      <Amount />
      <TextField aria-label="Shop" />
    </>,
  );
  const shop = page.getByRole("textbox", { name: "Shop" });
  await shop.click();
  await userEvent.keyboard("a1234");
  await expect.element(shop).toHaveValue("a1234");
});
