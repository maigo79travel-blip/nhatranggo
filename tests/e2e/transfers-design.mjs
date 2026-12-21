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
    await expect(page.locator("#bao-gia-xe [data-veh]")).toHaveCount(3);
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
  // The compact form keeps secondary channels in the support section.
  await expect(form.locator("form")).toHaveCount(1);
  await expect(page.locator('main a[href^="tel:"]').first()).toBeVisible();
  await expect(
    page.locator('main a[href^="https://zalo.me/"]').first(),
  ).toBeVisible();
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
  await expect(form.locator('[name="guests"]')).toHaveAttribute("max", "5");
  await expect(form.locator("#route-price")).toContainText("đ");
  const pickup = form.locator('[name="pickupAddress"]');
  const dropoff = form.locator('[name="dropoffAddress"]');
  const swap = form.getByRole("button", { name: "Đảo điểm đón và điểm đến" });
  await expect(pickup).not.toHaveAttribute("required");
  await expect(dropoff).toHaveAttribute("required");
  await dropoff.fill("20 Trần Phú");
  await swap.click();
  await expect(pickup).toHaveValue("20 Trần Phú");
  await expect(pickup).toHaveAttribute("required");
  await expect(dropoff).not.toHaveAttribute("required");
  await swap.click();
  await expect(dropoff).toHaveValue("20 Trần Phú");
  await expect(form.locator("#transfer-flight")).toBeVisible();
  await form.locator('[name="name"]').fill("Khách kiểm thử");
  await form.locator('[name="phone"]').fill("0901234567");
  await form.locator('input[value="round-trip"]').check();
  await expect(page.locator("#transfer-return-date")).toBeVisible();
  await expect(page.locator("#transfer-return-time")).toBeVisible();
  await page.locator("#transfer-return-date").fill(date);
  await page.locator("#transfer-return-time").fill("09:00");
  await form.getByRole("button", { name: "Gửi yêu cầu đặt xe" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(form.getByRole("alert")).toHaveText(
    "Thời điểm lượt về phải sau giờ đón lượt đi.",
  );
  await expect(page.locator(".transfer-vehicle-vip a")).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS transfers: five responsive widths, aligned selects, four fleet cards, three vehicle choices, secondary contacts, shared vehicle selection, inline price and return-date validation",
  );
} finally {
  await browser.close();
}
