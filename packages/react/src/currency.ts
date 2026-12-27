/**
 * What a field for amounts has to know about a currency. It is written down here instead of
 * asked of `Intl`, because Node and the browsers do not agree: the rupiah of Indonesia has no
 * decimals in Node and Chromium, and two in Firefox and Safari. The page of the server would
 * then differ from the one of the browser.
 */

/** How many decimals, by ISO 4217. Every currency that is not here has two. */
const DECIMALS: Record<number, string> = {
  0: "BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX UYI VND VUV XAF XOF XPF",
  3: "BHD IQD JOD KWD LYD OMR TND",
  4: "CLF UYW",
};

export function decimalsOf(currency: string): number {
  const found = Object.entries(DECIMALS).find(([, codes]) => codes.split(" ").includes(currency));
  return found ? Number(found[0]) : 2;
}

/** The won is a built-in word instead, because Korean writes it as one. */
const SYMBOLS: Record<string, string> = {
  AUD: "A$",
  CAD: "CA$",
  CNY: "¥",
  EUR: "€",
  GBP: "£",
  HKD: "HK$",
  INR: "₹",
  JPY: "¥",
  NZD: "NZ$",
  PHP: "₱",
  SGD: "S$",
  THB: "฿",
  TWD: "NT$",
  USD: "$",
  VND: "₫",
};

/** What people write for it. Its code, when there is nothing that everyone knows. */
export const symbolOf = (currency: string) => SYMBOLS[currency] ?? currency;

/**
 * Everything that can stand next to an amount in this currency, the longest first. Only for
 * reading what the user brings, so here it does no harm that browsers differ.
 */
export function markersOf(currency: string, label: string): string[] {
  const markers = new Set([label, currency, symbolOf(currency)]);
  if (currency === "KRW") markers.add("원").add("₩");
  for (const language of ["ko", "en"]) {
    for (const currencyDisplay of ["symbol", "narrowSymbol"] as const) {
      try {
        const format = new Intl.NumberFormat(language, {
          style: "currency",
          currency,
          currencyDisplay,
        });
        const part = format.formatToParts(1).find(({ type }) => type === "currency");
        if (part) markers.add(part.value);
      } catch {
        // Not three letters. The field still works, and shows what the product wrote.
      }
    }
  }
  return [...markers].filter(Boolean).sort((one, other) => other.length - one.length);
}
