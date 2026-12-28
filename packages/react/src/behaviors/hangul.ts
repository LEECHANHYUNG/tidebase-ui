const INITIALS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const MEDIALS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
/** A syllable without one of these counts as 0. */
const FINALS = "ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";

/** Letters that take two keys. `ㄲ` and `ㅒ` are not here: Shift makes them with one. */
const TWO_KEYS: Record<string, string> = {
  ...{ ㅘ: "ㅗㅏ", ㅙ: "ㅗㅐ", ㅚ: "ㅗㅣ", ㅝ: "ㅜㅓ", ㅞ: "ㅜㅔ", ㅟ: "ㅜㅣ", ㅢ: "ㅡㅣ" },
  ...{ ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ" },
  ...{ ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ" },
};

function lettersOf(character: string): string[] {
  const code = character.codePointAt(0) ?? 0;
  if (code >= 0xac00 && code <= 0xd7a3) {
    const index = code - 0xac00;
    return [
      INITIALS.charAt(Math.floor(index / 588)),
      MEDIALS.charAt(Math.floor((index % 588) / 28)),
      FINALS.charAt((index % 28) - 1),
    ];
  }
  // Single letters as Unicode stores them inside of a syllable.
  if (code >= 0x1100 && code <= 0x1112) return [INITIALS.charAt(code - 0x1100)];
  if (code >= 0x1161 && code <= 0x1175) return [MEDIALS.charAt(code - 0x1161)];
  if (code >= 0x11a8 && code <= 0x11c2) return [FINALS.charAt(code - 0x11a8)];
  return [character];
}

/**
 * The keys that someone presses to type a text, in lower case. Outside of a text field a
 * keyboard sends Korean letter by letter: `식비` is `ㅅㅣㄱㅂㅣ` in both. What was typed so far
 * is therefore the start of it at any moment, also when a letter will end up in the next
 * syllable.
 */
export function toKeys(text: string): string {
  // Some systems store `식` as three characters. This makes it one.
  return [...text.normalize("NFC").toLowerCase()]
    .flatMap(lettersOf)
    .map((letter) => TWO_KEYS[letter] ?? letter)
    .join("");
}
