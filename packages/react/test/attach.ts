import type { Part, Popup } from "@tidebase-ui/react/experimental/behaviors";

/** Connects a part to a plain element: what a bridge does, without React. */
export function attach(tag: string, part: Part, parent: HTMLElement, behavior: Popup) {
  const element = document.createElement(tag);
  const render = () => {
    for (const [name, value] of Object.entries(part.attributes())) {
      if (value === undefined) element.removeAttribute(name);
      else element.setAttribute(name, String(value));
    }
  };
  render();
  parent.append(element);
  behavior.subscribe(render);
  return { element, unmount: part.mount(element) };
}
