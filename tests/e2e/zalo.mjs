import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";

const base = process.env.TEST_URL || "http://localhost:3001";
assert(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  // Capture the clipboard locally and prevent all external navigation.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copiedTrip = text;
        },
      },
    });
    document.addEventListener(
      "click",
      (event) => {
        if (event.target.closest('a[target="_blank"]')) event.preventDefault();
      },
      true,
    );
  });
  const posts = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      /\/api\/(inquiries|bookings)/.test(request.url())
    )
      posts.push(request.url());
  });
  for (const type of ["hotel", "combo", "tour", "transfer"]) {
    await page.goto(base + "/yeu-cau?type=" + type);
    await page.locator("body[data-hydrated=true]").waitFor();
    const form = page.locator("form.public-form");
    if (type !== "transfer")
      await form.locator("[name=q]").fill("QA Nha Trang");
    await form.locator("[name=date]").fill("2099-09-01");
    if (type === "hotel")
      await form.locator("[name=returnDate]").fill("2099-09-05");
    await form.locator("[name=name]").fill("QA Zalo");
    await form.locator("[name=notes]").fill("QA details");
    const link = form.getByRole("link", { name: /Đặt qua Zalo/ });
    await expect(link).toHaveAttribute(
      "href",
      /^https:\/\/(www\.)?zalo\.me\/[\w.-]+\/?$/,
    );
    await expect(form.locator('a[href^="tel:"]')).toHaveCount(0);
    await link.click();
    const summary = await page.evaluate(() => window.copiedTrip);
    for (const field of ["QA Zalo", "QA details", "2099-09-01"])
      assert(summary.includes(field), field);
    if (type === "hotel") assert(summary.includes("2099-09-05"));
    if (type !== "transfer") assert(summary.includes("QA Nha Trang"));
  }
  assert.deepEqual(posts, []);
  console.log(
    "PASS Zalo contact summaries, mobile, no automatic booking or outbound chat",
  );
} finally {
  await browser.close();
}
