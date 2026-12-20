import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
const base = process.env.TEST_URL || "http://localhost:3001";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use a local test site");
const browser = await launchBrowser();
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const paths = [
    "/",
    "/khach-san",
    "/tour-hang-ngay",
    "/xe-dua-don",
    "/fast-track",
    "/blog",
    "/lien-he",
    "/tra-cuu",
    "/yeu-cau?type=hotel",
  ];
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(base + path);
      await expect(page.getByRole("main")).toBeVisible();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path + " overflow " + width,
      );
      if (width < 768)
        assert.ok(
          await page
            .locator(
              "main input:not([type=hidden]):not([type=checkbox]):not([type=radio]), main textarea, main select",
            )
            .evaluateAll((nodes) =>
              nodes
                .filter((n) => n.getBoundingClientRect().width > 0)
                .every((n) => parseFloat(getComputedStyle(n).fontSize) >= 16),
            ),
          path + " mobile input font",
        );
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/");
  const floating = page.getByRole("navigation", {
    name: "Liên hệ nhanh",
    exact: true,
  });
  await expect(
    floating.locator("[data-contact-channel]").first(),
  ).not.toBeVisible();
  await floating.getByRole("button", { name: "Liên hệ", exact: true }).click();
  await expect(floating.locator("[data-contact-channel]")).toHaveCount(6);
  for (const item of await floating.locator("[data-contact-channel]").all())
    await expect(item).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(floating.locator(".floating-contact-toggle")).toBeFocused();
  await expect(
    floating.locator("[data-contact-channel]").first(),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Mở menu", exact: true }).click();
  await page
    .locator("#mobile-navigation")
    .getByRole("link", { name: "Tra cứu booking", exact: true })
    .click();
  await expect(page).toHaveURL(base + "/tra-cuu");
  const id = "11111111-1111-4111-8111-111111111111";
  await page.route("**/api/bookings/lookup", (route) => {
    const url = new URL(route.request().url());
    assert.equal(url.search, "");
    assert.equal(route.request().method(),"POST");
    assert.equal(route.request().postDataJSON().phone,"0901234567");
    assert.equal(route.request().postDataJSON().id, id);
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        title: "Yêu cầu kiểm tra UX",
        status: "pending",
        departure_date: "2099-12-01",
        return_date: "2099-12-03",
        guests: 2,
      }),
    });
  });
  await page.getByLabel("Mã booking", { exact: true }).fill(" " + id + " ");
  await page
    .getByLabel("Số điện thoại đã đặt", { exact: true })
    .fill("090 123 4567");
  await page
    .getByRole("button", { name: "Tra cứu booking", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Yêu cầu kiểm tra UX", exact: true }),
  ).toBeFocused();
  await expect(page.getByRole("status")).not.toContainText("2099-12-01");
  await expect(page.getByRole("status")).toContainText("2099");
  await page.goto(base + "/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", {
    name: "Chuyển đến nội dung chính",
    exact: true,
  });
  await skip.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#noi-dung-chinh")).toBeFocused();
  for (const item of await page.locator(".site-footer ul a").all())
    assert.ok((await item.boundingBox()).height >= 44);
  await page.route("**/api/inquiries", (route) =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ id }),
    }),
  );
  await page.goto(
    base + "/yeu-cau?type=hotel&q=UX&date=2099-12-01&returnDate=2099-12-03",
  );
  await page.locator("input[name=name]").fill("Khách kiểm tra UX");
  await page.locator("input[name=phone]").fill("090 123 4567");
  await page.getByRole("button", { name: "Gửi yêu cầu", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Đã nhận yêu cầu", exact: true }),
  ).toBeFocused();
  await page
    .getByRole("button", { name: "Sao chép mã yêu cầu", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Đã sao chép mã yêu cầu", exact: true }),
  ).toBeVisible();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), id);
  await expect(
    page.getByRole("link", { name: "Theo dõi yêu cầu", exact: true }),
  ).toHaveAttribute("href", "/tra-cuu?id=" + id);
  await page.evaluate(() =>
    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: async () => {
        throw Error("Clipboard restricted for test");
      },
    }),
  );
  const copyButton = page.getByRole("button", {
    name: "Đã sao chép mã yêu cầu",
    exact: true,
  });
  await copyButton.click();
  await expect(copyButton).toBeFocused();
  assert.equal(await page.locator("body > textarea").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS public UX: 36 responsive pages, mobile input sizing, collapsed contact channels, Escape/focus, menu lookup, pasted phone/code, localized dates, skip link and footer tap targets",
  );
} finally {
  await browser.close();
}
