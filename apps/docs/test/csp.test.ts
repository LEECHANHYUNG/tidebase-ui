import { themeCookieName, themeScriptHash } from "@tidebase-ui/react";
import { expect, inject, test } from "vitest";
import { open, useBrowser } from "./open";

const path = `${inject("url")}/checks/csp`;

useBrowser();

test("the policy allows no inline code, and its nonce is new every time", async () => {
  const read = async () => (await fetch(path)).headers.get("content-security-policy") ?? "";
  const [policy, next] = [await read(), await read()];
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("style-src 'self';");
  expect(policy).toContain(themeScriptHash);
  expect(policy).not.toContain("unsafe");
  const nonce = /'nonce-([^']+)'/.exec(policy)?.[1];
  expect(nonce).toBeTruthy();
  expect(next).not.toContain(nonce);
});

test.each(["light", "dark"] as const)(
  "buttons, their pending state and the theme work without a violation, %s",
  async (colorScheme) => {
    const { page, problems, close } = await open(path, { colorScheme });
    const shown = await page.evaluate(() => {
      const style = getComputedStyle(document.querySelector("main button")!);
      return {
        radius: style.borderRadius,
        fonts: document.fonts.check('16px "Pretendard Variable"'),
      };
    });
    // The CSS and the font arrived.
    expect(shown).toEqual({ radius: "9999px", fonts: true });

    const save = page.getByRole("button", { name: "눌러서 저장" });
    await save.click();
    await expect.poll(() => save.getAttribute("aria-disabled")).toBe("true");
    await expect.poll(() => page.locator("[aria-live=polite]").textContent()).toContain("처리 중");
    await expect
      .poll(() => page.getByLabel("저장한 횟수").textContent(), { timeout: 5000 })
      .toBe("1번");

    await page.getByRole("button", { name: "어둡게" }).click();
    await page.reload({ waitUntil: "networkidle" });
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
    expect(await page.getByRole("button", { name: "어둡게" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(problems).toEqual([]);
    await close();
  },
);

test("the script for the theme runs, before React does", async () => {
  const { page, close } = await open("about:blank");
  await page.context().addCookies([{ name: themeCookieName, value: "dark", url: path }]);
  // The server writes `system` for a cookie that it cannot see.
  await page.route(path, async (route) => {
    const { cookie: _, ...headers } = await route.request().allHeaders();
    await route.fulfill({ response: await route.fetch({ headers: { ...headers, cookie: "" } }) });
  });
  await page.route(/\.js(\?|$)/, (route) => route.abort());
  const html = page.waitForResponse(path);
  await page.goto(path);
  expect(await (await html).text()).toContain('data-theme="system"');
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
  await close();
});

test("a script that the policy does not know is stopped, and the rest still works", async () => {
  const response = await fetch(`${path}?unlisted`);
  expect(await response.text()).toContain("실행됐습니다!");
  const { page, problems, close } = await open(`${path}?unlisted`);
  expect(await page.locator("#policy").textContent()).toBe(
    "허용하지 않은 스크립트가 실행되지 않았습니다.",
  );
  expect(problems).toHaveLength(1);
  expect(problems[0]).toMatch(/Content Security Policy/);
  await page.getByRole("button", { name: "밝게" }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("light");
  await close();
});
