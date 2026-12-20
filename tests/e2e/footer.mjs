import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";

const base = process.env.TEST_URL || "http://localhost:3001";
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.request.get(base + "/api/version");
  assert.equal(response.status(), 200);
  assert.match(response.headers()["cache-control"], /no-store/);
  const version = await response.json();
  assert.deepEqual(Object.keys(version).sort(), [
    "commit",
    "environment",
    "version",
  ]);
  assert.match(version.version, /^\d+\.\d+\.\d+/);
  assert.match(version.commit, /^(?:[a-f\d]{7,64}|unknown)$/);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + "/");
    await page.locator("body[data-hydrated=true]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const footer = page.locator("footer");
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.locator("[data-build-commit]")).toHaveAttribute(
      "data-build-commit",
      version.commit,
    );
    await expect(footer.locator("[data-build-version]")).toHaveAttribute(
      "data-build-version",
      version.version,
    );
    await expect(footer.locator("[data-build-environment]")).toHaveAttribute(
      "data-build-environment",
      version.environment,
    );
    await expect(footer.locator("h2")).toHaveCount(3);
    await expect(footer.locator('a[href^="mailto:"]').first()).toBeVisible();
    await expect(footer.locator(".site-footer-social-link")).toHaveCount(4);
    for (const name of ["Facebook", "Instagram", "YouTube", "TikTok"])
      await expect(
        footer.getByRole("link", { name, exact: true }),
      ).toBeVisible();
    const geometry = await footer
      .locator(".site-footer-grid")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      );
    assert.equal(geometry, width >= 1024 ? 4 : 2);
    for (const image of await footer.locator("img").all()) {
      assert.ok(
        await image.evaluate((img) => img.complete && img.naturalWidth > 0),
        "Missing footer asset: " + (await image.getAttribute("src")),
      );
      const src = await image.getAttribute("src");
      if (src.includes("/figma-footer/")) {
        const rect = await image.boundingBox();
        const expected = /phone|mail|pin/.test(src) ? 23.7481 : 22;
        assert.ok(
          Math.abs(rect.width - expected) < 0.1 &&
            Math.abs(rect.height - expected) < 0.1,
          "Distorted asset: " + src,
        );
      }
    }
    if (width < 1024)
      for (const link of await footer.locator("ul a").all())
        assert.ok(
          (await link.boundingBox()).height >= 44,
          "Small touch target",
        );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Footer overflow at " + width,
    );
    await footer.screenshot({ path: `/tmp/nhatranggo-footer-${width}.png` });
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS Figma footer: four desktop columns, original icon dimensions, working local assets, mobile targets/layouts and matching public version API/footer",
  );
} finally {
  await browser.close();
}
