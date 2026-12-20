import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";

const base = process.env.TEST_URL || "http://localhost:3001";
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + "/xe-dua-don");
    await page.locator("body[data-hydrated=true]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".transfer-highlights li")).toHaveCount(4);
    await expect(page.locator(".transfer-vehicle-card")).toHaveCount(4);
    const columns = await page
      .locator(".transfer-fleet-grid")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      );
    assert.equal(columns, width >= 1024 ? 4 : width >= 640 ? 2 : 1);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `Overflow at ${width}`,
    );
    const trigger = page.locator("#pickup-select");
    await trigger.click();
    const menu = page.getByRole("listbox");
    await expect(menu).toBeVisible();
    const inputBox = await trigger.boundingBox();
    const menuBox = await page.locator("[data-select-menu]").boundingBox();
    assert.ok(
      Math.abs(inputBox.width - menuBox.width) < 2,
      `Select width at ${width}`,
    );
    await page.keyboard.press("Escape");
    await page.screenshot({
      path: `/tmp/nhatranggo-transfers-${width}.png`,
      fullPage: true,
    });
  }
  const form = page.locator("#bao-gia-xe");
  const secondary = form.locator("details");
  await expect(secondary).not.toHaveAttribute("open");
  await secondary.locator("summary").click();
  await expect(secondary.getByRole("button")).toBeVisible();
  await expect(secondary.locator('a[href^="tel:"]')).toBeVisible();
  await secondary.locator("summary").click();
  await page
    .locator('.transfer-vehicle-card a[href="#bao-gia-xe"]')
    .nth(1)
    .click();
  await expect(form.locator('[data-veh="7cho"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const date = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
  await page.locator("#transfer-date").fill(date);
  await form.locator('input[name="departureTime"]').fill("10:00");
  const quote = page.waitForResponse(
    (res) =>
      res.url().includes("/api/fares?") && res.request().method() === "GET",
  );
  await page.locator("#btn-search-fare").click();
  assert.equal((await quote).status(), 200);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("dialog").getByRole("heading", { level: 3 }),
  ).toContainText("7");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await form.locator('input[value="round-trip"]').check();
  await expect(page.locator("#transfer-return-date")).toBeVisible();
  await expect(page.locator("#transfer-return-time")).toBeVisible();
  await page.locator("#transfer-return-date").fill(date);
  await page.locator("#transfer-return-time").fill("09:00");
  await page.locator("#btn-search-fare").click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.locator("#route-price")).toHaveText(
    "Thời điểm lượt về phải sau giờ đón lượt đi.",
  );
  await expect(page.locator(".transfer-vehicle-vip a")).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS transfers: five responsive widths, aligned selects, four fleet cards/highlights, secondary contacts, shared vehicle selection, live fare lookup and return-date validation",
  );
} finally {
  await browser.close();
}
