/** Attributes a behavior puts on an element, under their HTML names. */
export interface PartAttributes {
  id?: string;
  type?: "button";
  role?: string;
  tabindex?: number;
  popover?: "manual";
  "aria-haspopup"?: "menu";
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  "aria-label"?: string | undefined;
  "aria-labelledby"?: string | undefined;
  "data-open"?: "" | undefined;
}

/** One element of a component, described without any framework. */
export interface Part {
  /** Safe to call on the server. Read it again whenever the behavior notifies. */
  attributes(): PartAttributes;
  /** Adds the event listeners. Returns a function that removes them. */
  mount(element: HTMLElement): () => void;
}
