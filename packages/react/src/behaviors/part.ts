/**
 * Attributes a behavior puts on an element, under their HTML names. One that is
 * `undefined` has to come off again.
 */
export interface PartAttributes {
  id?: string;
  type?: "button" | undefined;
  role?: string;
  tabindex?: number | undefined;
  disabled?: true | undefined;
  hidden?: true | undefined;
  popover?: "manual";
  "aria-haspopup"?: "menu" | "dialog";
  "aria-expanded"?: boolean;
  "aria-controls"?: string | undefined;
  "aria-label"?: string | undefined;
  "aria-labelledby"?: string | undefined;
  "aria-describedby"?: string | undefined;
  "aria-checked"?: boolean | undefined;
  "aria-pressed"?: boolean;
  "aria-selected"?: boolean;
  "aria-orientation"?: "vertical" | undefined;
  "aria-disabled"?: true | undefined;
  "aria-readonly"?: true | undefined;
  "aria-required"?: true | undefined;
  "data-open"?: "" | undefined;
  "data-selected"?: "" | undefined;
  "data-disabled"?: "" | undefined;
  "data-readonly"?: "" | undefined;
  "data-required"?: "" | undefined;
}

/**
 * One element of a component, described without any framework. Where several elements are
 * the same part, such as the items of a list, `Options` is what tells them apart. `Written`
 * are the attributes that it writes itself, so nobody else can.
 */
export interface Part<Options = void, Written extends keyof PartAttributes = keyof PartAttributes> {
  /** Safe to call on the server. Read it again whenever the behavior notifies. */
  attributes(options: Options): Pick<PartAttributes, Written>;
  /**
   * Adds the event listeners. Returns a function that removes them. When the options
   * change, remove them and mount the element again.
   */
  mount(element: HTMLElement, options: Options): () => void;
}

/** Options that may be left out completely, as in `attributes()`. */
// biome-ignore lint/suspicious/noConfusingVoidType: only `void` lets a call leave out the argument.
export type Optional<Options> = Options | void;
