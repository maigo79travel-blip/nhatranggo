import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
const base = process.env.TEST_URL;
if (
  process.env.TEST_DISPOSABLE_DB !== "1" ||
  !base ||
  !["localhost", "127.0.0.1"].includes(new URL(base).hostname)
)
  throw Error("Requires a disposable local site.");
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(8000);
  page.on("dialog", (dialog) => dialog.accept());
  const login = await page.request.post(base + "/api/admin/session", {
    headers: { origin: base },
    data: {
      username: process.env.TEST_ADMIN_USER,
      password: process.env.TEST_ADMIN_PASSWORD,
    },
  });
  assert.equal(login.status(), 200);
  const name = "QA Hotel " + randomUUID().slice(0, 8);
  const list = base + "/admin/khach-san";
  const field = (key) => page.locator('[name="' + key + '"]');
  const click = (label) =>
    page.getByRole("button", { name: label, exact: true }).click();
  async function save(resource, method, label) {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().endsWith("/api/admin/" + resource) &&
          r.request().method() === method,
      ),
      click(label),
    ]);
    assert.ok(response.ok(), await response.text());
    return (await response.json()).data;
  }
  const amenityName = "Pool " + randomUUID().slice(0, 8);
  const catalog = list + "/tien-nghi";
  await page.goto(catalog + "/them-moi");
  await field("title").fill(amenityName);
  await page.locator("[name=icon][value=pool]").check();
  await field("position").fill("7");
  const amenity = await save("amenities", "POST", "Lưu thay đổi");
  assert.equal(amenity.icon, "pool");
  const pick = () =>
    page.getByRole("checkbox", { name: amenityName, exact: true });
  await page.waitForURL(catalog);
  const row = page
    .locator(".ad-amenity-list li")
    .filter({ hasText: amenityName });
  await expect(row).toContainText("Chưa sử dụng");
  const buttonBox = await row
    .getByRole("button", { name: "Sửa" })
    .boundingBox();
  assert.ok(buttonBox.x + buttonBox.width <= 390);
  await page.goto(list + "/them-moi");
  await field("title").fill(name);
  await field("price").fill("950000");
  await field("rating").fill("4.7");
  await field("content:hotel-stars").fill("4 sao");
  await field("content:hotel-review-label").fill("Tốt");
  await field("content:hotel-review-count").fill("18 đánh giá");
  await pick().check();
  await click("Xem đã chọn (1)");
  await expect(pick()).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: "WiFi", exact: true }),
  ).toHaveCount(0);
  await click("Hiện tất cả");
  await page
    .locator('[name="hotel-policy-option"][value="free-cancel"]')
    .check();
  const gallery = field("content:hotel-gallery");
  await page
    .locator("input[type=file][multiple]")
    .setInputFiles([
      "public/images/35b38682657b6ce8.jpg",
      "public/images/4b66d83a9bc98726.jpg",
    ]);
  await expect(gallery).toHaveValue(/^\/api\/media\/\w+\n\/api\/media\/\w+$/);
  const photos = (await gallery.inputValue()).split("\n");
  await click("Đưa ảnh 2 lên trước");
  await expect(gallery).toHaveValue(photos.reverse().join("\n"));
  await click("Gỡ ảnh 2");
  await expect(gallery).toHaveValue(photos[0]);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const hotel = await save("products", "POST", "Đăng khách sạn");
  assert.deepEqual(hotel.amenity_ids, [amenity.id]);
  assert.equal(hotel.content["hotel-gallery"].value, photos[0]);
  await page
    .getByRole("link", { name: "Thêm phòng cho khách sạn này" })
    .click();
  await expect
    .poll(() =>
      page
        .locator("form.ad-editor")
        .evaluate((form) => new FormData(form).get("product_id")),
    )
    .toBe(hotel.id);
  await field("title").fill("Phòng QA");
  await field("capacity").fill("2");
  await field("price").fill("950000");
  await field("stock").fill("5");
  await pick().check();
  await field("amenities").fill("WiFi\nMinibar");
  await field("stay_rules").fill("Nhận phòng từ 14:00");
  await field("gallery").fill(photos.join("\n"));
  const room = await save("rooms", "POST", "Lưu thay đổi");
  assert.deepEqual(room.amenity_ids, [amenity.id]);
  assert.equal(room.product_id, hotel.id);
  const site = base + "/khach-san/" + hotel.id;
  await page.goto(site);
  await expect(page.locator("main")).toContainText(amenityName);
  await expect(page.locator('[aria-label="4 sao"]')).toHaveCount(1);
  await expect(page.locator("#danh-gia")).toContainText("Tốt · 18 đánh giá");
  await expect(
    page.getByText("Phòng QA", { exact: true }).first(),
  ).toBeVisible();
  await page.locator("[data-room-id] a").first().click();
  const detail = page.locator('main[aria-labelledby="room-title"]');
  await expect(detail).toContainText(amenityName);
  await expect(detail).toContainText("Minibar");
  await expect(detail).toContainText("Nhận phòng từ 14:00");
  await detail.locator("[aria-pressed]").nth(1).click();
  await expect(detail.locator("[aria-live]")).toHaveText("2/2");
  await detail.getByRole("link", { name: "Xem tất cả hạng phòng" }).click();
  await expect(page).toHaveURL(site + "#hang-phong");
  async function edit() {
    await page.goto(list);
    await page.getByLabel("Tìm dữ liệu", { exact: true }).fill(name);
    await click(name);
  }
  await edit();
  await page.getByText("Dịch vụ & tiện ích khách sạn", { exact: true }).click();
  await expect(pick()).toBeChecked();
  await field("content:hotel-stars").fill("5 sao");
  await save("products", "PATCH", "Lưu thay đổi");
  await page.goto(site);
  await expect(page.locator('[aria-label="5 sao"]')).toHaveCount(1);
  await edit();
  await save("products", "DELETE", "Ẩn khách sạn khỏi website");
  assert.equal((await page.request.get(site)).status(), 404);
  await edit();
  await field("active").check();
  await save("products", "PATCH", "Lưu thay đổi");
  assert.equal((await page.request.get(site)).status(), 200);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(base + "/khach-san");
  await page
    .locator(".hotel-sidebar")
    .getByRole("checkbox", { name: amenityName })
    .check();
  await expect(page.locator("[data-product-id]")).toHaveCount(1);
  await expect(page.locator("[data-product-id]")).toHaveAttribute(
    "data-product-id",
    hotel.id,
  );
  await page
    .locator(".hotel-sidebar")
    .getByRole("checkbox", { name: /Miễn phí hủy phòng/ })
    .check();
  await expect(page.locator("[data-product-id]")).toHaveCount(1);
  async function editAmenity() {
    await page.goto(catalog);
    await page.getByLabel("Tìm dữ liệu", { exact: true }).fill(amenity.id);
    await expect(row).toContainText("1 khách sạn · 1 loại phòng");
    await click("Sửa");
  }
  await editAmenity();
  await field("title").fill(amenityName + " VIP");
  await save("amenities", "PATCH", "Lưu thay đổi");
  await page.goto(site);
  await expect(page.locator("main")).toContainText(amenityName + " VIP");
  await editAmenity();
  const blocked = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/admin/amenities") &&
        r.request().method() === "DELETE",
    ),
    click("Xóa"),
  ]);
  assert.equal(blocked[0].status(), 409);
  await field("active").uncheck();
  await save("amenities", "PATCH", "Lưu thay đổi");
  await page.goto(site);
  await expect(page.locator("main")).not.toContainText(amenityName);
  await page.goto(base + "/khach-san");
  await expect(page.locator(".hotel-sidebar")).not.toContainText(amenityName);
  await page.goto(catalog + "/them-moi");
  await field("title").fill("Unused " + amenityName);
  const unused = await save("amenities", "POST", "Lưu thay đổi");
  await page.waitForURL(catalog);
  await page.getByLabel("Tìm dữ liệu", { exact: true }).fill(unused.id);
  await click("Sửa");
  await save("amenities", "DELETE", "Xóa");
  async function editRoom() {
    await page.goto(list + "/loai-phong");
    await page.getByLabel("Tìm dữ liệu", { exact: true }).fill(room.id);
    await click("Sửa");
  }
  await editRoom();
  await field("title").fill("Suite " + name);
  await save("rooms", "PATCH", "Lưu thay đổi");
  await page.goto(site);
  await expect(
    page.getByText("Suite " + name, { exact: true }).first(),
  ).toBeVisible();
  await editRoom();
  await save("rooms", "DELETE", "Ẩn / Ngừng hoạt động");
  await page.goto(site);
  await expect(page.getByText("Suite " + name, { exact: true })).toHaveCount(0);
  await page.goto(base + "/admin/noi-dung/xe-dua-don");
  await page
    .getByLabel("Tìm dữ liệu", { exact: true })
    .fill("transfers.answer-1");
  await click("Câu trả lời thường gặp số 1");
  await field("value").fill("QA đón khách " + name);
  await save("content", "PATCH", "Lưu thay đổi");
  await page.goto(base + "/xe-dua-don");
  await expect(
    page.getByText("QA đón khách " + name, { exact: true }),
  ).toBeVisible();
  console.log(
    "PASS admin catalog, mobile gallery, room assignment, public data, archive and restore",
  );
} finally {
  await browser.close();
}
