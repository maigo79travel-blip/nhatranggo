import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import pg from "pg";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";

const base = process.env.TEST_URL || "http://localhost:3001";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use a local test site");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const id = "tour-details-qa-" + randomUUID();
const hiddenId = id + "-hidden";
const content = Object.fromEntries(
  Object.entries({
    "tour-summary": "Giới thiệu tour thử nghiệm",
    "tour-duration": "1 ngày",
    "tour-meeting-point": "Điểm tập trung thử nghiệm",
    "tour-itinerary":
      "08:00 - Tập trung\nHướng dẫn viên đón khách.\n\n09:00 - Tham quan\nTham quan theo lịch trình.",
    "tour-included": "Hướng dẫn viên\nVé tham quan",
    "tour-excluded": "Chi phí cá nhân",
    "tour-policy": "Liên hệ để xác nhận ngày đi.",
  }).map(([key, value]) => [key, { kind: "text", label: key, value }]),
);
let browser;
await db.connect();
try {
  await db.query(
    `INSERT INTO products(id,type,title,location,price,active,supply_verified,price_verified,content)
    VALUES($1,'tour',$1,'Nha Trang',150000,true,true,true,$2),($3,'tour',$3,'Nha Trang',150000,true,false,true,'{}')`,
    [id, content, hiddenId],
  );
  browser = await launchBrowser();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  assert.equal(
    (await page.request.get(base + "/tour-hang-ngay/" + hiddenId)).status(),
    404,
  );
  assert.equal(
    (await page.request.get(base + "/tour-hang-ngay/missing-tour")).status(),
    404,
  );
  await page.goto(base + "/tour-hang-ngay?q=" + id);
  await page.locator("h3").getByRole("link", { name: id, exact: true }).click();
  await expect(page).toHaveURL(base + "/tour-hang-ngay/" + id);
  await expect(page.locator("#lich-trinh ol > li")).toHaveCount(2);
  await page.getByRole("button", { name: "Giá bao gồm", exact: true }).click();
  await expect(page.locator("#bao-gom")).toBeVisible();
  await expect(page.locator("#lich-trinh")).toBeHidden();
  await page
    .getByRole("button", { name: "Lịch trình chi tiết", exact: true })
    .click();
  await expect(page.locator("#lich-trinh")).toBeVisible();
  await expect(page.locator("#bao-gom")).toContainText("Vé tham quan");
  await expect(page.locator("#luu-y")).toContainText("Liên hệ để xác nhận");
  await page
    .locator("#dat-tour")
    .getByRole("button", { name: "Đặt tour", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow at " + width,
    );
  }
  const credentials = process.env.TEST_ADMIN_USER
    ? ""
    : await fs.readFile(".local/admin-access.txt", "utf8");
  const login = await page.request.post(base + "/api/admin/session", {
    headers: { origin: base },
    data: {
      username:
        process.env.TEST_ADMIN_USER ||
        credentials.match(/^Username: (.+)$/m)[1],
      password:
        process.env.TEST_ADMIN_PASSWORD ||
        credentials.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + "/admin/tour");
  await page.getByLabel("Tìm dữ liệu", { exact: true }).fill(id);
  await page.getByRole("button", { name: id, exact: true }).click();
  const editor = page.getByRole("dialog");
  await editor
    .locator("summary")
    .filter({ hasText: "Trang chi tiết tour & lịch trình" })
    .click();
  const updated = "10:00 - Lịch trình cập nhật\nNội dung do admin cập nhật.";
  await editor.getByLabel("Lịch trình chi tiết", { exact: true }).fill(updated);
  const photos = [
    "/images/35b38682657b6ce8.jpg",
    "/images/4b66d83a9bc98726.jpg",
    "/images/a40e97132e6874e5.jpg",
  ];
  await editor
    .getByLabel("Ảnh lịch trình", { exact: true })
    .fill(photos.join("\n"));
  const saved = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/admin/products") &&
      r.request().method() === "PATCH",
  );
  await editor
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  assert.equal((await saved).status(), 200);
  await expect(editor).toHaveCount(0);
  await page.goto(base + "/tour-hang-ngay/" + id);
  await expect(page.locator("#lich-trinh")).toContainText(
    "Lịch trình cập nhật",
  );
  await expect(page.locator("#lich-trinh img")).toHaveAttribute(
    "src",
    photos[0],
  );
  await page.locator("main button img").nth(1).click();
  await expect(page.locator("dialog[open] img")).toHaveAttribute(
    "src",
    photos[1],
  );
  await page.keyboard.press("Escape");
  assert.equal(
    (await db.query("SELECT content FROM products WHERE id=$1", [id])).rows[0]
      .content["tour-itinerary"].value,
    updated,
  );
  const unsafe = '<script>alert("unsafe")</script>';
  await db.query(
    `UPDATE products SET content=jsonb_set(content,'{tour-itinerary,value}',to_jsonb($2::text)) WHERE id=$1`,
    [id, unsafe],
  );
  await page.reload();
  await expect(page.locator("#lich-trinh")).toContainText(unsafe);
  assert.equal(await page.locator("#lich-trinh script").count(), 0);
  await db.query("UPDATE products SET content='{}'::jsonb WHERE id=$1", [id]);
  await page.reload();
  await expect(page.locator("#lich-trinh")).toContainText(
    "Lịch trình chi tiết đang được cập nhật",
  );
  await expect(page.locator("#lich-trinh ol")).toHaveCount(0);
  console.log(
    "PASS tour details: navigation, itinerary, price terms, booking dialog, 320–1440 layouts, admin persistence, XSS escaping and unpublished/empty content",
  );
} finally {
  if (browser) await browser.close();
  await db.query("DELETE FROM products WHERE id=ANY($1::text[])", [
    [id, hiddenId],
  ]);
  await db.end();
}
