/**
 * Red, green and blue of an `oklch()` color, as amounts of light. The math is from CSS Color 4.
 * How much shows through it does not count.
 */
function toLight(color: string): [number, number, number] {
  const [lightness, chroma, hue] = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ [\d.]+)?\)$/
    .exec(color)!
    .slice(1)
    .map(Number) as [number, number, number];
  const angle = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(angle);
  const b = chroma * Math.sin(angle);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/**
 * Whether every screen can show a color. A browser moves any other color to one that the
 * screen has, so the contrast measured here would not be what people see.
 */
export function isInSrgb(color: string): boolean {
  // Half a step of the 256 that a screen has, near black.
  const slack = 0.5 / 255 / 12.92;
  return toLight(color).every((value) => value >= -slack && value <= 1 + slack);
}

/** Brightness of a color as WCAG 2 measures it. */
function luminance(color: string): number {
  const [red, green, blue] = toLight(color).map((value) => Math.min(1, Math.max(0, value))) as [
    number,
    number,
    number,
  ];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** Contrast between two colors: 1 for the same color, 21 for black on white. */
export function contrast(one: string, other: string): number {
  const [low, high] = [luminance(one), luminance(other)].sort((a, b) => a - b) as [number, number];
  return (high + 0.05) / (low + 0.05);
}
