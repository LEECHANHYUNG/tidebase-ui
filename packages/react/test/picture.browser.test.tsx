import { Button } from "@tidebase-ui/react";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@tidebase-ui/react/experimental";
import type { ReactNode } from "react";
import { afterEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { compare } from "./picture.tsx";

/** A letter in a part of the font that nothing else here needs. */
const RARE = "뷁";

let shot: { area: DOMRect; isFontReady: boolean } | undefined;

// Takes the place of the real one, which compares on GitHub only.
expect.extend({
  toMatchScreenshot(target: { element(): Element }) {
    shot = {
      area: target.element().getBoundingClientRect(),
      isFontReady: document.fonts.check('17px "Pretendard Variable"', RARE),
    };
    return { pass: true, message: () => "" };
  },
});

afterEach(() => {
  shot = undefined;
});

const boxOf = (testId: string) => page.getByTestId(testId).element().getBoundingClientRect();
const SCREEN = { left: 0, top: 0, width: 390, height: 664 };

/** Something at a place of its own, whatever is around it. */
const at = (style: object, more?: object) => (
  <div data-testid="far" style={{ position: "fixed", width: 40, height: 40, ...style }} {...more} />
);

// First, because a part of the font that has arrived once stays.
describe("the font has arrived for", () => {
  test.each<[string, ReactNode, (() => Promise<void>)?]>([
    ["what is typed", <input key="" />, () => userEvent.type(page.getByRole("textbox"), RARE)],
    ["a value", <input key="" defaultValue={RARE} />],
    ["a placeholder", <textarea key="" placeholder={RARE} />],
    ["text", <p key="">{RARE}</p>],
  ])("%s", async (_name, ui, prepare) => {
    await compare("name", ui, prepare);
    expect(shot?.isFontReady).toBe(true);
  });
});

describe("the picture shows", () => {
  test("only the frame, as long as everything is inside of it", async () => {
    // A pending button also has words that only screen readers get, at the end of the page.
    await compare("name", <Button pending>Save</Button>, async () => {
      await expect.poll(() => document.querySelector("[data-tide-announcer]")).not.toBeNull();
    });
    expect(shot?.area).toEqual(boxOf("picture"));
    expect(shot?.area.height).toBeLessThan(200);
  });

  test("the whole screen when a menu is open", async () => {
    const menu = (
      <Menu>
        <MenuTrigger>Edit</MenuTrigger>
        <MenuContent data-testid="menu">
          <MenuItem onSelect={() => {}}>Copy</MenuItem>
          <MenuItem onSelect={() => {}}>Delete</MenuItem>
        </MenuContent>
      </Menu>
    );
    await compare("name", menu, async () => {
      await page.getByRole("button", { name: "Edit" }).click();
      await expect.element(page.getByRole("menu")).toBeVisible();
    });
    expect(boxOf("menu").bottom).toBeGreaterThan(boxOf("picture").bottom);
    expect(shot?.area).toMatchObject(SCREEN);
  });

  test("the whole screen when anything else is outside of the frame", async () => {
    await compare("name", at({ left: 300, top: 600 }));
    expect(shot?.area).toMatchObject(SCREEN);
  });

  test("only the frame when what is outside cannot be seen", async () => {
    const list = (
      <div style={{ width: 40, height: 40, overflow: "auto" }}>
        <p style={{ height: 2000 }}>Long</p>
      </div>
    );
    const hidden = at({ left: 300, top: 600, visibility: "hidden" });
    await compare("name", [list, hidden]);
    expect(shot?.area).toEqual(boxOf("picture"));
  });
});

test.each([
  ["left", { left: -20, top: 0 }],
  ["bottom", { left: 0, top: 640 }],
])("something that is cut off at the %s of the screen fails", async (_name, place) => {
  await expect(compare("name", at(place))).rejects.toThrow("does not fit on the screen");
  expect(shot).toBeUndefined();
});
