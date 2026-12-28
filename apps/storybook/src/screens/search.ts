import type { Transaction } from "./sample-data";

// What two letters are pressed for one: `ㄳ` is `ㄱㅅ`, `ㅘ` is `ㅗㅏ`. In the order of Unicode.
const FINALS = split(
  "ㄱ ㄲ ㄱㅅ ㄴ ㄴㅈ ㄴㅎ ㄷ ㄹ ㄹㄱ ㄹㅁ ㄹㅂ ㄹㅅ ㄹㅌ ㄹㅍ ㄹㅎ ㅁ ㅂ ㅂㅅ ㅅ ㅆ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ",
);
const VOWELS = split(
  "ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅗㅏ ㅗㅐ ㅗㅣ ㅛ ㅜ ㅜㅓ ㅜㅔ ㅜㅣ ㅠ ㅡ ㅡㅣ ㅣ",
);

function split(letters: string) {
  return letters.normalize("NFKD").split(" ");
}

/**
 * The letters of a text in the order in which they are typed, without spaces. While someone
 * types `달걀`, the field says `닭` for a moment. No shop has that in its name, but its letters
 * are the start of those of `달걀`.
 */
const toLetters = (text: string) =>
  text
    .toLowerCase()
    .replace(/\s/g, "")
    .normalize("NFKD")
    .replace(/[\u11a8-\u11c2]/g, (it) => FINALS[it.charCodeAt(0) - 0x11a8] ?? it)
    .replace(/[\u1161-\u1175]/g, (it) => VOWELS[it.charCodeAt(0) - 0x1161] ?? it);

/** Finds those with `query` in the name of the shop or in the memo. */
export function search(transactions: readonly Transaction[], query: string) {
  const letters = toLetters(query);
  return transactions.filter(({ shop, memo = "" }) =>
    [shop, memo].some((it) => toLetters(it).includes(letters)),
  );
}
