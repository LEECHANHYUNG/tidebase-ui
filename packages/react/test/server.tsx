import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { TwoMenus } from "./fixture.tsx";

export function render() {
  if (typeof document !== "undefined") throw new Error("This must run without a DOM.");
  return renderToString(
    <StrictMode>
      <TwoMenus />
    </StrictMode>,
  );
}
