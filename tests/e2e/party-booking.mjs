import { launchBrowser } from "./browser.mjs";
import { expect } from "@playwright/test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";

assert.equal(process.env.TEST_DISPOSABLE_DB, "1");
const base = process.env.TEST_URL || "http://localhost:3001";
const local = ["localhost", "127.0.0.1"];
assert(
  local.includes(new URL(base).hostname) &&
    local.includes(new URL(process.env.DATABASE_URL).hostname),
);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const id = "qa-" + randomUUID(),
  room = randomUUID();
await db.connect();

const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  const go = async (path) => {
    await page.goto(base + path);
    await page.waitForSelector("body[data-hydrated=true]");
  };
  await db.query(
    "UPDATE notification_settings SET enabled=false WHERE id='telegram'",
  );
  await db.query(
    "INSERT INTO products(id,type,title,location,price,active,supply_verified,price_verified) VALUES($1,'hotel',$1,'Nha Trang',100000,true,true,true)",
    [id],
  );
  await db.query(
    "INSERT INTO rooms(id,product_id,title,price,capacity,stock,active,supply_verified,price_verified) VALUES($1,$2,'QA',100000,2,3,true,true,true)",
    [room, id],
  );
  await go(
    "/khach-san/" + id + "?date=2099-11-01&returnDate=2099-11-03&guests=4",
  );
  await page.locator("#hang-phong a[href*='roomCount=2']").first().click();
  await expect(page.locator("#hang-phong")).toContainText("400.000đ");
  const book = page.locator("[data-room-id] button").first();
  await book.click();
  const d = page.locator(".hotel-request");
  await d.getByText("Chỉnh sửa", { exact: true }).click();
  await expect(d).toContainText("400.000đ");
  await d.getByLabel("Người lớn", { exact: true }).fill("3");
  await d.getByLabel("Trẻ em", { exact: true }).fill("1");
  await d.locator("aside select:not([name])").selectOption("6");
  await d.locator("[name=name]").fill("QA Party");
  await d.locator("[name=phone]").fill("0904567999");
  await d.locator("[name=ride]").check();
  await d.locator("[name=email]").fill("hotel@example.org");
  await d.locator("[name=arrival]").selectOption({ index: 1 });
  await d.locator("[name=reply][value=phone]").check();
  await d.getByText("Áp dụng", { exact: true }).click();
  await d.getByText("Chỉnh sửa", { exact: true }).click();
  await expect(d.locator("[name=name]")).toHaveValue("QA Party");
  await expect(d.locator("aside select:not([name])")).toHaveValue("6");
  const res = page.waitForResponse((r) => r.url().endsWith("/api/bookings"), {
    timeout: 6000,
  });
  await d.getByRole("button", { name: "Gửi yêu cầu đặt phòng" }).click();
  assert.equal((await res).status(), 201);
  const {
    rows: [row],
  } = await db.query(
    "SELECT guests,room_count,notes FROM bookings WHERE product_id=$1",
    [id],
  );
  assert.equal(row.room_count, 2);
  assert.equal(row.guests, 4);
  assert.match(row.notes, /Tuổi của trẻ: 6/);
  assert.match(row.notes, /Cần xe đưa đón/);
  assert.match(row.notes, /hotel@example.org/);
  assert.match(row.notes, /14:00/);
  assert.match(row.notes, /Liên hệ qua: Điện thoại/);
  await d.getByText("Quay lại chọn phòng").click();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await go("/yeu-thich");
  await expect(page.locator("main section").first()).toContainText(id);
  await page.getByRole("button", { name: "Bỏ lưu" }).click();
  await expect(page.locator("main section").first()).not.toContainText(id);
  await expect(page.locator("main section").last()).toContainText(id);
  await go("/xe-dua-don");
  const form = page.locator("#bao-gia-xe");
  await form.locator("[name=guests]").fill("6");
  await expect(form.locator('[data-veh="16cho"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(form.locator('[data-veh="4cho"]')).toBeDisabled();
  await expect(form.locator('[data-veh="7cho"]')).toBeDisabled();
  console.log(
    "PASS mobile multi-room allocation, children, pickup, draft, favorites, history, vehicle capacity",
  );
} finally {
  await browser.close();

  await db.query(
    "DELETE FROM notification_jobs WHERE request_id IN (SELECT id FROM bookings WHERE product_id=$1)",
    [id],
  );
  await db.query(
    "DELETE FROM booking_history WHERE booking_id IN (SELECT id FROM bookings WHERE product_id=$1)",
    [id],
  );
  await db.query("DELETE FROM bookings WHERE product_id=$1", [id]);
  await db.query("DELETE FROM rooms WHERE id=$1", [room]);
  await db.query("DELETE FROM products WHERE id=$1", [id]);
  await db.end();
}
