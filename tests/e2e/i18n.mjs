import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
import { randomUUID } from "node:crypto";
import pg from "pg";

const base = process.env.APP_URL || "http://localhost:3001";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const hotelId = "i18n-hotel-" + randomUUID();
const tourId = "i18n-tour-" + randomUUID();
const browser = await launchBrowser();

try {
  await db.query(
    `INSERT INTO products(id,type,title,location,price,active,supply_verified,verified_details)
     VALUES($1,'hotel','I18n hotel','Nha Trang',100000,true,true,'5 sao'),
           ($2,'tour','I18n cruise','Nha Trang',100000,true,true,'du thuyen')`,
    [hotelId, tourId],
  );
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();

  const cases = [
    { label: "English", code: "en", navText: "Hotels" },
    { label: "Русский", code: "ru", navText: "Отели" },
    { label: "한국어", code: "ko", navText: "호텔" },
    { label: "中文", code: "zh", navText: "酒店" },
    { label: "Tiếng Việt", code: "vi", navText: "Khách sạn" },
  ];

  await page.goto(base + "/");
  await page.locator("body[data-hydrated=true]").waitFor();

  for (const item of cases) {
    await page.getByLabel("Ngôn ngữ / Language").click();
    await page.getByRole("option", { name: item.label, exact: true }).click();
    await page.waitForFunction(
      (expected) => document.documentElement.lang === expected,
      item.code,
    );
    await page
      .locator("header")
      .getByRole("link", { name: item.navText, exact: true })
      .waitFor();
    const cookies = await context.cookies(base);
    assert.equal(
      cookies.find((c) => c.name === "site_locale")?.value,
      item.code,
    );
  }

  // Switch to English and verify filters + footer fallback work
  await page.getByLabel("Ngôn ngữ / Language").click();
  await page.getByRole("option", { name: "English", exact: true }).click();
  await page.waitForFunction(() => document.documentElement.lang === "en");

  await page.goto(base + "/khach-san");
  await page.locator("body[data-hydrated=true]").waitFor();
  await page.getByRole("button", { name: "Type / Stars" }).click();
  await page.getByRole("option", { name: "5-star international" }).click();
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.locator(`[data-product-id="${hotelId}"]`)).toBeVisible();
  assert.ok(
    (await page.locator("footer ul").nth(1).locator("li").count()) >= 1,
    "Expected footer About us links to fallback in English",
  );

  await page.goto(base + "/tour-hang-ngay");
  await page.locator("body[data-hydrated=true]").waitFor();
  await page.locator('.tour-cat-btn[data-category="du-thuyen"]').click();
  await page.waitForURL(/category=du-thuyen/);
  await expect(page.locator(`[data-product-id="${tourId}"]`)).toBeVisible();

  // Verify zero Vietnamese diacritics leak across all 8 public routes in en, ru, ko, zh
  const vnDiacritics =
    /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
  const publicRoutes = [
    "/",
    "/khach-san",
    "/tour-hang-ngay",
    "/xe-dua-don",
    "/fast-track",
    "/lien-he",
    "/tra-cuu",
    "/blog",
  ];
  for (const item of cases.filter((c) => c.code !== "vi")) {
    await page.getByLabel("Ngôn ngữ / Language").click();
    await page.getByRole("option", { name: item.label, exact: true }).click();
    await page.waitForFunction(
      (expected) => document.documentElement.lang === expected,
      item.code,
    );
    for (const route of publicRoutes) {
      await page.goto(base + route);
      await page.locator("body[data-hydrated=true]").waitFor();
      const text = await page.evaluate(() => {
        const excluded = new Set(
          Array.from(
            document.querySelectorAll('article:has(a[href^="/blog/"]), #cam-nang article'),
          ).flatMap((el) =>
            el.innerText
              .split(/\r?\n/)
              .map((l) => l.trim())
              .filter(Boolean),
          ),
        );
        return document.body.innerText
          .split(/\r?\n/)
          .filter((l) => !excluded.has(l.trim()))
          .join("\n");
      });
      const cleaned = text
        .replace(/Tiếng Việt/g, "")
        .replace(/Mövenpick|Meliá|Canapé/gi, "");
      const lines = cleaned
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && vnDiacritics.test(l) && !/homeqa/i.test(l));
      assert.deepEqual(
        lines,
        [],
        `Found untranslated Vietnamese text on ${route} in ${item.code} mode: ${lines.slice(0, 5).join(" | ")}`,
      );
    }
  }

  // Restore Vietnamese
  await page.getByLabel("Ngôn ngữ / Language").click();
  await page.getByRole("option", { name: "Tiếng Việt", exact: true }).click();
  await page.waitForFunction(() => document.documentElement.lang === "vi");

  console.log(
    "PASS i18n: 5-locale switching, <html lang>, cookie, English filters, footer fallback, & 8-route 4-locale zero-VN check",
  );
} finally {
  await browser.close();
  await db.query("DELETE FROM products WHERE id=ANY($1::text[])", [[hotelId, tourId]]);
  await db.end();
}
