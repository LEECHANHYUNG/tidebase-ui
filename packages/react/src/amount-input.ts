import { type Edited, edit, isText, read, toAmount, toText } from "./amount.ts";

/** What can change while the field is there. */
export interface AmountRules {
  decimals: number;
  /** What may stand next to an amount. See `markersOf`. */
  markers: () => string[];
  /** Runs as soon as the amount may be another one, before any handler of React. */
  onAmount: () => void;
  /**
   * Runs when the text was put right later than the change. The product may not know of the
   * amount yet, or hold another one.
   */
  onSettled: () => void;
  /** Runs when the text has followed a reset. Like in any other field, nobody is told of it. */
  onReset: () => void;
}

interface Range {
  start: number;
  end: number;
}

/**
 * Keeps the text of an `<input>` an amount with commas, while the user types.
 *
 * Whatever it changes, it changes through the commands of the browser. Setting `value` would
 * throw away what the user can undo. Most changes it makes before the browser makes its own,
 * so that one key is one step to undo. The rest it puts right afterwards: phones do not let
 * anyone stop a key, and nobody may touch a character that is still being put together.
 */
export class AmountInput {
  readonly #node: HTMLInputElement;
  #rules: AmountRules;
  /** The last text that was an amount. What is in the field can be something else for a moment. */
  #text: string;
  /** What the text stands for right now, also in the middle of a character. */
  #shown: string;
  /** What was selected before the change that is about to arrive. */
  #range: Range | undefined;
  /** What `given` should be instead. Later the caret may no longer be where the change was. */
  #guessed: { given: string; next: Edited | undefined } | undefined;
  /** Could the change have been stopped? On a phone it often cannot. */
  #isStoppable = false;
  #isComposing = false;
  /** The text in the field is not put right yet. */
  #isOpen = false;
  #isOwn = false;
  /** A reset that the text may not have followed yet. */
  #reset: Event | undefined;
  #life: AbortSignal | undefined;

  constructor(node: HTMLInputElement, rules: AmountRules) {
    this.#node = node;
    this.#rules = rules;
    this.#text = node.defaultValue;
    this.#shown = this.#text;
  }

  /** The amount that shows, also right after a reset. */
  get amount(): number | null {
    this.#followReset();
    return toAmount(this.#shown);
  }

  /** Is there text that still has to be put right? The product may not know of it yet. */
  get isOpen(): boolean {
    return this.#isOpen;
  }

  /**
   * Shows an amount of the product while an `<Activity>` hides the field. Nobody sees it, but the
   * browser goes on checking whether there is any text.
   */
  showWhileAway(text: string): void {
    if (this.#life?.aborted) this.#node.value = text;
  }

  /** Can run again after what it returns, for the same field. */
  start(): () => void {
    const node = this.#node;
    const stop = new AbortController();
    const { signal } = stop;
    this.#life = signal;
    node.addEventListener("beforeinput", (event) => this.#onBeforeInput(event), { signal });
    node.addEventListener("input", (event) => this.#onInput(event as InputEvent), { signal });
    node.addEventListener("compositionstart", () => this.#onCompositionStart(), { signal });
    node.addEventListener("compositionend", () => this.#onCompositionEnd(), { signal });
    node.addEventListener("blur", () => this.#onBlur(), { signal });
    // Not at the document: this event does not leave a shadow root.
    const root = node.getRootNode();
    root.addEventListener("reset", (event) => this.#onReset(event), { signal, capture: true });
    this.#takeOver();
    return () => {
      stop.abort();
      this.#finish();
    };
  }

  /** Nobody listens from now on, but the form can still send the amount. */
  #finish(): void {
    this.#followReset();
    const wasOpen = this.#isOpen;
    this.#isOpen = false;
    this.#isComposing = false;
    const text = toText(this.amount, this.#rules.decimals);
    if (wasOpen || text !== this.#text) this.#put(text);
    if (wasOpen) this.#rules.onSettled();
  }

  /**
   * Call it after React has drawn. `amount` is the one of the product, if it holds one. Returns
   * whether the amount is another one because the new currency has fewer decimals.
   */
  update(rules: AmountRules, amount: number | null | undefined): boolean {
    this.#followReset();
    const { decimals } = this.#rules;
    const before = this.amount;
    this.#rules = rules;
    if (this.#isComposing || this.#isOpen) return false;
    // React changes the text by itself when `defaultValue` changes and nobody has typed.
    this.#accept(this.#node.value);
    const text = toText(amount === undefined ? this.amount : amount, rules.decimals);
    const isOther = amount !== undefined && toAmount(text) !== this.amount;
    if (!isOther && decimals === rules.decimals) return false;
    this.#put(text);
    return decimals !== rules.decimals && this.amount !== before;
  }

  #onReset(event: Event): void {
    if (event.target !== this.#node.form) return;
    // It arrives before the browser changes the text.
    this.#reset = event;
    setTimeout(() => this.#followReset());
  }

  /** The user, React or an `<Activity>` can be faster than the timer, so they all ask first. */
  #followReset(): void {
    const event = this.#reset;
    if (!event || event.eventPhase !== Event.NONE) return;
    this.#reset = undefined;
    if (event.defaultPrevented) return;
    this.#isOpen = false;
    this.#accept(this.#node.value);
    if (this.#isComposing) {
      // Chromium drops the character and never says that it is over. If another browser goes on
      // with it, that happens at the caret.
      this.#isComposing = false;
      this.#range = this.#selection();
    }
    this.#rules.onReset();
  }

  /** The user can type before React is there, and a form can be reset while nobody listens. */
  #takeOver(): void {
    const given = this.#node.value;
    if (given === this.#text) return;
    const { decimals } = this.#rules;
    // The commas of the server are in there too, and by now in the wrong places.
    const plain = this.#text.includes(",") ? given.replaceAll(",", "") : given;
    const next = this.#whole(given) ?? this.#whole(plain);
    this.#put(next ? toText(toAmount(next.text), decimals) : this.#text);
  }

  #onBeforeInput(event: InputEvent): void {
    const { inputType, data } = event;
    if (this.#isOwn) return;
    this.#followReset();
    if (this.#isComposing || event.isComposing || inputType.startsWith("history")) return;
    if (this.#isOpen) this.#settle();
    const range = this.#selection();
    this.#range = range;
    this.#isStoppable = event.cancelable;
    if (!event.cancelable) return;

    // By now a cut is in the clipboard.
    if (/^delete(Content(Backward|Forward)|ByCut)$/.test(inputType)) {
      this.#stop(event);
      this.#write(this.#remove(range, inputType.endsWith("Forward")));
    } else if (inputType.startsWith("insert") && inputType !== "insertFromDrop" && data !== null) {
      const next = this.#insert(range, data);
      const caret = range.start + data.length;
      const own = this.#text.slice(0, range.start) + data + this.#text.slice(range.end);
      if (next?.text === own && next.caret === caret) return;
      this.#stop(event);
      if (next) this.#write(next);
    }
  }

  /** The browser makes no change, so what is known about it must not count for the next one. */
  #stop(event: InputEvent): void {
    event.preventDefault();
    this.#range = undefined;
    this.#isStoppable = false;
  }

  #onInput(event: InputEvent): void {
    const { inputType = "" } = event;
    const isStoppable = this.#isStoppable;
    this.#isStoppable = false;
    if (this.#isOwn) {
      if (inputType.startsWith("history")) event.stopImmediatePropagation();
      else this.#rules.onAmount();
    } else if (this.#isComposing || /composition/i.test(inputType)) {
      this.#isOpen = true;
      this.#shown = this.#guess(inputType)?.text ?? this.#text;
      this.#rules.onAmount();
    } else if (inputType.startsWith("history")) {
      this.#onHistory(inputType === "historyRedo" ? "redo" : "undo", event);
    } else if (isStoppable && this.#guess(inputType)?.text !== this.#node.value) {
      // Such as deleting a word: nobody knows before how much the browser takes for one. Safari
      // only now writes down what there is to undo. A change made in here would end up before
      // the one of the browser, and undoing both would leave another amount.
      event.stopImmediatePropagation();
      this.#isOpen = true;
      this.#shown = this.#guess(inputType)?.text ?? this.#text;
      this.#rules.onAmount();
      this.#later(() => this.#settle(inputType));
    } else if (this.#settle(inputType)) {
      // The change that this made has an event of its own, and nobody has to hear of both.
      event.stopImmediatePropagation();
    } else {
      this.#rules.onAmount();
    }
  }

  #onCompositionStart(): void {
    this.#followReset();
    this.#isComposing = true;
    // After a character that is not put right yet, the range from before it still counts.
    if (!this.#isOpen) this.#range = this.#selection();
  }

  #onCompositionEnd(): void {
    this.#isComposing = false;
    // Not at once: the browser may still be busy with the character, and would add it again.
    this.#later(() => this.#settle());
  }

  /** Runs once the browser is done with a change, if the text still has to be put right. */
  #later(action: () => void): void {
    const life = this.#life;
    setTimeout(() => {
      if (!this.#isOpen || this.#isComposing || life?.aborted) return;
      action();
      this.#rules.onSettled();
    });
  }

  #onBlur(): void {
    this.#isComposing = false;
    if (this.#isOpen) {
      this.#settle();
      this.#rules.onSettled();
    }
    // Only the window lost focus. The user comes back to `12.` and goes on with the cents.
    if (this.#hasFocus()) return;
    // `12.` and `007` are fine while typing. Afterwards it looks like any other amount.
    const text = toText(this.amount, this.#rules.decimals);
    if (text !== this.#text) this.#put(text);
  }

  /** The browser has gone one step back or forth. */
  #onHistory(command: "undo" | "redo", event: InputEvent): void {
    const { value } = this.#node;
    if (isText(value, this.#rules.decimals) && !(this.#isOpen && value === this.#text)) {
      this.#isOpen = false;
      this.#accept(value);
      this.#rules.onAmount();
      // Browsers select what came back. The next digit would replace it.
      this.#place(this.#selection().end);
      return;
    }
    // This text was only there until it was put right, so it is no step for the user. Safari
    // takes the next one by itself, in the same key.
    event.stopImmediatePropagation();
    this.#isOpen = true;
    this.#later(() => this.#skip(command));
  }

  /** Goes on until there is an amount, and another one than before the user went back. */
  #skip(command: "undo" | "redo"): void {
    const node = this.#node;
    const isAmount = () => isText(node.value, this.#rules.decimals);
    for (let before = ""; node.value !== before; ) {
      if (isAmount() && node.value !== this.#text) break;
      before = node.value;
      this.#run(command);
    }
    this.#isOpen = false;
    if (!isAmount()) {
      this.#put(this.#text);
      return;
    }
    const isOther = node.value !== this.#text;
    this.#accept(node.value);
    if (isOther) this.#announce();
    this.#place(this.#selection().end);
  }

  /** Puts the text right after a change of the browser. Returns whether it had to. */
  #settle(inputType = ""): boolean {
    const given = this.#node.value;
    const next = this.#guess(inputType);
    this.#isOpen = false;
    if (next?.text === given) {
      this.#accept(given);
      return false;
    }
    this.#write(next ?? { text: this.#text, caret: this.#range?.end ?? this.#text.length });
    return true;
  }

  /** What the text should be now that the browser has made a change by itself. */
  #guess(inputType: string): Edited | undefined {
    const given = this.#node.value;
    if (this.#guessed?.given !== given) {
      this.#guessed = { given, next: this.#correct(given, this.#selection().end, inputType) };
    }
    return this.#guessed.next;
  }

  #correct(given: string, caret: number, inputType: string): Edited | undefined {
    const old = this.#text;
    if (given === old) return { text: old, caret };
    const { start, end } = this.#range ?? { start: 0, end: old.length };
    const after = old.length - end;
    const isThere =
      given.length >= start + after &&
      given.startsWith(old.slice(0, start)) &&
      given.endsWith(old.slice(end));
    if (isThere && given.length > start + after) {
      return this.#insert({ start, end }, given.slice(start, given.length - after));
    }
    const change = changeAt(caret, old, given) ?? differenceOf(old, given);
    return change.insert === ""
      ? this.#remove(change, inputType.endsWith("Forward"))
      : this.#insert(change, change.insert);
  }

  #whole(given: string): Edited | undefined {
    const digits = read(given, this.#rules.decimals, this.#rules.markers());
    if (given === "") return { text: "", caret: 0 };
    return digits === undefined ? undefined : edit("", 0, 0, digits, this.#rules.decimals);
  }

  #insert({ start, end }: Range, given: string): Edited | undefined {
    const { decimals, markers } = this.#rules;
    // Most keys are a digit, and need no list of markers.
    const digits = /^\d$/.test(given) ? given : read(given, decimals, markers());
    return digits === undefined ? undefined : edit(this.#text, start, end, digits, decimals);
  }

  /** A comma alone would come right back, as if the key did nothing. Its digit goes instead. */
  #remove({ start, end }: Range, isForward: boolean): Edited {
    const text = this.#text;
    let from = start;
    let to = end;
    const isEmpty = () => text.slice(from, to).replaceAll(",", "") === "";
    if (isForward) while (isEmpty() && to < text.length) to++;
    else while (isEmpty() && from > 0) from--;
    return edit(text, from, to, "", this.#rules.decimals) ?? { text, caret: from };
  }

  #accept(text: string): void {
    this.#text = text;
    this.#shown = text;
    this.#range = undefined;
    this.#guessed = undefined;
  }

  /** Changes the text as if the user had. React and the product hear of it as usual. */
  #write({ text, caret }: Edited): void {
    const node = this.#node;
    this.#accept(text);
    if (node.value !== text && this.#hasFocus()) {
      const { start, end, insert } = differenceOf(node.value, text);
      node.setSelectionRange(start, end);
      this.#run(insert ? "insertText" : "delete", insert);
    }
    // The product heard of it already, and may have put another amount there.
    if (this.#text !== text) return;
    if (node.value !== text) {
      // Around React, which would otherwise think that it knows of the change.
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(node, text);
      this.#announce();
      if (this.#text !== text) return;
    }
    this.#place(caret);
  }

  /** Changes the text without telling anyone. What the user did before cannot be undone then. */
  #put(text: string): void {
    const node = this.#node;
    const fromEnd = node.value.length - this.#selection().end;
    this.#accept(text);
    if (node.value === text) return;
    node.value = text;
    this.#place(Math.max(0, text.length - fromEnd));
  }

  /** Tells React and the product of a change that had no event of its own. */
  #announce(): void {
    this.#isOwn = true;
    this.#node.dispatchEvent(new InputEvent("input", { bubbles: true }));
    this.#isOwn = false;
  }

  #run(command: string, text?: string): void {
    this.#isOwn = true;
    this.#node.ownerDocument.execCommand(command, false, text);
    this.#isOwn = false;
  }

  #selection(): Range {
    const { selectionStart, selectionEnd, value } = this.#node;
    return { start: selectionStart ?? value.length, end: selectionEnd ?? value.length };
  }

  /** Safari would move focus here if there was none. */
  #place(caret: number): void {
    if (this.#hasFocus()) this.#node.setSelectionRange(caret, caret);
  }

  #hasFocus(): boolean {
    return (this.#node.getRootNode() as Document | ShadowRoot).activeElement === this.#node;
  }
}

/**
 * What the browser took away or added, if that ended at the caret. Between equal digits the two
 * texts alone do not tell where it was: `1,000,000` has one zero less wherever one goes.
 */
function changeAt(
  caret: number,
  old: string,
  now: string,
): (Range & { insert: string }) | undefined {
  const start = Math.min(caret, caret - (now.length - old.length));
  const end = old.length - (now.length - caret);
  const isAll =
    start >= 0 &&
    old.slice(0, start) === now.slice(0, start) &&
    old.slice(end) === now.slice(caret);
  return isAll ? { start, end, insert: now.slice(start, caret) } : undefined;
}

/** The one part of a text that is another one now. */
function differenceOf(old: string, now: string): Range & { insert: string } {
  const most = Math.min(old.length, now.length);
  let start = 0;
  while (start < most && old[start] === now[start]) start++;
  let same = 0;
  while (same < most - start && old.at(-1 - same) === now.at(-1 - same)) same++;
  return { start, end: old.length - same, insert: now.slice(start, now.length - same) };
}
