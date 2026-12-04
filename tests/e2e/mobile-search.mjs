import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";

const base = process.env.TEST_URL || "http://localhost:3001";
const browser = await launchBrowser();
try {
  for (const width of [320, 390]) {
    const viewport = { width, height: 844 };
    const offline = await browser.newPage({
      viewport,
      javaScriptEnabled: false,
      hasTouch: true,
    });
    await offline.goto(base);
    await offline.locator('[data-service-type="transfer"]').tap();
    await expect(offline.locator('input[name="pickup"]')).toBeVisible();
    await offline.close();

    const page = await browser.newPage({ viewport, hasTouch: true });
    await page.goto(base);
    await page.locator("body[data-hydrated=true]").waitFor();
    const search = page.locator("[data-home-search]");
    await search.locator('input[name="q"]').tap();
    await expect(search.getByRole("option").first()).toBeVisible();
    await search.locator('input[name="q"]').fill("bai dai");
    await search.getByRole("option").first().tap();
    await expect(search.locator('input[name="area"]')).toHaveValue(/Bãi Dài/);
    await search.locator('input[name="date"]').fill("2099-12-01");
    await search.locator('input[name="returnDate"]').fill("2099-12-03");
    await search.locator('input[name="guests"]').fill("3");
    await search.locator('[type="submit"]').tap();
    await page.waitForURL("**/khach-san?*");
    await expect(page.locator('input[name="returnDate"]')).toHaveValue(
      "2099-12-03",
    );
    await expect(page.locator('input[name="guests"]')).toHaveValue("3");
    await page.goto(base);
    await page.locator("body[data-hydrated=true]").waitFor();
    await search.locator('[data-service-type="transfer"]').tap();
    for (const [name, term] of [
      ["pickup", "san bay"],
      ["dropoff", "trung tam"],
    ]) {
      await search.locator(`input[name="${name}"]`).fill(term);
      await search.getByRole("option").first().tap();
    }
    await search.locator('input[name="departureTime"]').fill("22:30");
    await search.locator('input[name="date"]').fill("2099-12-01");
    await search.locator('[type="submit"]').tap();
    await page.waitForURL("**/xe-dua-don?*");
    await expect(page.locator("[data-service-id]").first()).toContainText(
      "50.000đ",
    );
    await page.locator("[data-service-id] button").first().tap();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Đóng", exact: true })
      .tap();
    await page.locator('input[name="pickup"]').fill("42 Đường kiểm tra");
    await page.locator('.catalog-filters [type="submit"]').tap();
    await expect(page.locator('a[href^="/yeu-cau?"]')).toBeVisible();
    const request = new URL(
      await page.locator('a[href^="/yeu-cau?"]').getAttribute("href"),
      base,
    );
    assert.equal(request.searchParams.get("pickup"), "42 Đường kiểm tra");
    assert.equal(request.searchParams.get("departureTime"), "22:30");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.close();
  }
  console.log(
    "PASS 320px and 390px touch search, pre-hydration tab, area, dates, guests, priced and free-text routes",
  );
} finally {
  await browser.close();
}
