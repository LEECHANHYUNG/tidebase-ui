import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { fixtures } from "./fixture.tsx";

export function render(name: keyof typeof fixtures) {
  if (typeof document !== "undefined") throw new Error("This must run without a DOM.");
  return renderToString(<StrictMode>{fixtures[name]}</StrictMode>);
}
