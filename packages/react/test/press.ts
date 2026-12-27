import { page } from "vitest/browser";

/**
 * Presses the button "Save" with the mouse.
 *
 * Now and then the page hears only the end of a press in Firefox, and then nothing was pressed.
 * Only if it has not heard the start, this presses again. What comes of a press is not looked at.
 */
export async function pressSave() {
  let isHeard = false;
  const hear = () => {
    isHeard = true;
  };
  window.addEventListener("mousedown", hear, true);
  try {
    for (let times = 0; !isHeard && times < 3; times++) {
      await page.getByRole("button", { name: "Save" }).click();
    }
  } finally {
    window.removeEventListener("mousedown", hear, true);
  }
}
