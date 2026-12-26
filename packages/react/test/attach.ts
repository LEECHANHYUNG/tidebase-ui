import type { Part } from "@tidebase-ui/react/experimental/behaviors";

/** Connects a part to a plain element: what a bridge does, without React. */
export function attach<Options = void>(
  tag: string,
  part: Part<Options>,
  parent: HTMLElement,
  behavior: { subscribe(listener: () => void): () => void },
  options: Options = undefined as Options,
) {
  const element = document.createElement(tag);
  const render = () => {
    for (const [name, value] of Object.entries(part.attributes(options))) {
      if (value === undefined) element.removeAttribute(name);
      else element.setAttribute(name, String(value));
    }
  };
  render();
  parent.append(element);
  behavior.subscribe(render);
  return { element, unmount: part.mount(element, options) };
}
