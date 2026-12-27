/**
 * The raw values. They are not public and only semantic.ts may use them.
 *
 * Numbers are the lightness of a color times 1000. Values marked "derived" are not in
 * docs/design: a pressed color is the resting one moved about as far as the design moves
 * its main button, and a hover color lies halfway between the two.
 */
/** Surfaces. */
export const mauve = {
  920: "oklch(0.92 0.012 340)",
  915: "oklch(0.915 0.02 340)",
  /** Derived. */
  890: "oklch(0.89 0.0225 340)",
  /** Derived. */
  865: "oklch(0.865 0.025 340)",
  /** Derived. */
  410: "oklch(0.41 0.03 330)",
  /** Derived. */
  385: "oklch(0.385 0.03 330)",
  370: "oklch(0.37 0.025 330)",
  360: "oklch(0.36 0.03 330)",
};

/** Text, and surfaces as dark or as light as text. */
export const ink = {
  995: "oklch(0.995 0.003 340)",
  955: "oklch(0.955 0.01 340)",
  /** Derived. */
  910: "oklch(0.91 0.01 340)",
  /** Derived. */
  865: "oklch(0.865 0.01 340)",
  740: "oklch(0.74 0.02 335)",
  540: "oklch(0.54 0.025 335)",
  /** Derived. */
  360: "oklch(0.36 0.035 335)",
  /** Derived. */
  315: "oklch(0.315 0.035 335)",
  270: "oklch(0.27 0.035 335)",
  220: "oklch(0.22 0.05 335)",
};

/** The brand. */
export const plum = {
  910: "oklch(0.91 0.06 338)",
  /** Derived. */
  865: "oklch(0.865 0.085 338)",
  820: "oklch(0.82 0.11 338)",
  450: "oklch(0.45 0.155 338)",
  /** Derived. */
  405: "oklch(0.405 0.1475 338)",
  360: "oklch(0.36 0.14 338)",
};

/** Errors and losses. */
export const red = {
  955: "oklch(0.955 0.02 35)",
  /** Derived. */
  930: "oklch(0.93 0.03 35)",
  /** Derived. */
  905: "oklch(0.905 0.04 35)",
  /** Derived. */
  890: "oklch(0.89 0.055 30)",
  /** Derived. */
  845: "oklch(0.845 0.08 30)",
  800: "oklch(0.8 0.105 30)",
  500: "oklch(0.5 0.175 30)",
  /** Derived. */
  455: "oklch(0.455 0.1675 30)",
  /** Derived. */
  410: "oklch(0.41 0.16 30)",
  /** Derived. */
  380: "oklch(0.38 0.07 28)",
  /** Derived. */
  355: "oklch(0.355 0.07 28)",
  330: "oklch(0.33 0.07 28)",
};

/** Read off the pictures in docs/design, which give no numbers for shadows. */
export const shadow = {
  lowOnLight: "0 1px 2px oklch(0.27 0.035 335 / 0.08), 0 6px 18px oklch(0.27 0.035 335 / 0.1)",
  lowOnDark: "0 1px 2px oklch(0 0 0 / 0.3), 0 6px 18px oklch(0 0 0 / 0.45)",
};
