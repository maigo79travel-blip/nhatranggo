import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import pg from "pg";
import { launchBrowser } from "./browser.mjs";

const base = process.env.TEST_URL || "http://localhost:3001";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const credentials =
  process.env.TEST_ADMIN_USER && process.env.TEST_ADMIN_PASSWORD
    ? ""
    : await fs.readFile(".local/admin-access.txt", "utf8");
const adminUser =
  process.env.TEST_ADMIN_USER || credentials.match(/^Username: (.+)$/m)[1];
const adminPass =
  process.env.TEST_ADMIN_PASSWORD ||
  credentials.match(/^Password: (.+)$/m)[1];

const qaPhone = "09" + Date.now().toString().slice(-8);
const createdBookingIds = [];
const createdInquiryIds = [];
const pricedTourId = "qa-priced-" + randomUUID();
const hiddenTourId = "qa-hidden-" + randomUUID();
const quoteTourId = "qa-quote-" + randomUUID();
const tempUserIds = [];
const originalTelegram = (
  await db.query("SELECT * FROM notification_settings WHERE id='telegram'")
).rows[0];

const browser = await launchBrowser();

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  // 1. /xe-dua-don ward zones, night surcharge, autocomplete, unified "Đặt xe" + Zalo/Copy
  await page.goto(base + "/xe-dua-don");
  await page.locator("body[data-hydrated=true]").waitFor();
  await expect(page.locator('header a[href="/tra-cuu"]')).toHaveCount(1);

  await page.locator("#dropoff-select").click();
  await expect(
    page.getByRole("option", { name: "Bắc Nha Trang (P. Bắc Nha Trang)", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("option", { name: "Tây Nha Trang (P. Tây Nha Trang)", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("option", { name: "Bắc / Tây Nha Trang", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("option", { name: "Bắc Nha Trang (P. Bắc Nha Trang)", exact: true })
    .click();

  await page.locator("#transfer-date").fill("2099-12-10");
  await page.getByLabel("Giờ đón", { exact: true }).fill("22:00");
  await page.locator("#route-price").filter({ hasText: "400.000đ" }).waitFor();
  await expect(page.locator("#bao-gia-xe")).toContainText("Phụ thu đêm (21:00 – trước 06:00)");

  const transferDialog = page.locator("#bao-gia-xe");
  await transferDialog.waitFor({ state: "visible" });
  const airport = "Ga quốc tế Cam Ranh";
  const hotel = "18 Phạm Văn Đồng, P. Bắc Nha Trang";
  await page.route("**/api/places?*", async (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    const place = q === "Cam Ranh"
      ? { label: airport, coordinates: [109.22, 12.01] }
      : { label: hotel, coordinates: [109.20, 12.28] };
    await route.fulfill({ json: { places: [{ ...place, detail: "" }] } });
  });
  await page.route("**/api/road-distance?*", async (route) => {
    const params = new URL(route.request().url()).searchParams;
    assert.equal(params.get("from"), "109.22,12.01");
    assert.equal(params.get("to"), "109.2,12.28");
    await route.fulfill({ json: { distanceKm: 39.8 } });
  });
  const pickupField = transferDialog.locator('input[name="pickupAddress"]');
  const dropoffField = transferDialog.locator('input[name="dropoffAddress"]');
  await pickupField.fill("Cam Ranh");
  await transferDialog.getByRole("option", { name: airport }).click();
  await dropoffField.fill("Phạm Văn Đồng");
  await transferDialog.getByRole("option", { name: hotel }).click();
  await expect(transferDialog).toContainText("39,8 km");
  await dropoffField.fill("Nhập tay");
  await expect(transferDialog).not.toContainText("39,8 km");
  await dropoffField.fill("Phạm Văn Đồng");
  await transferDialog.getByRole("option", { name: hotel }).click();
  await expect(transferDialog).toContainText("39,8 km");
  await transferDialog.getByLabel("Họ và tên", { exact: true }).fill("Khách Đặt Xe QA");
  await transferDialog.getByLabel("Số điện thoại", { exact: true }).fill(qaPhone);

  await expect(transferDialog.getByRole("link", { name: /Đặt qua Zalo/ })).toBeVisible();
  await transferDialog.locator("summary").click();
  await expect(transferDialog.getByRole("button", { name: /Sao chép thông tin chuyến/ })).toBeVisible();
  await expect(transferDialog.locator('a[href^="tel:"]')).toBeVisible();

  await transferDialog.getByRole("button", { name: /Sao chép thông tin chuyến/ }).click();
  const copiedBeforeSubmit = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copiedBeforeSubmit, /18 Phạm Văn Đồng, P\. Bắc Nha Trang/);
  assert.match(copiedBeforeSubmit, /400\.000đ/);
  assert.match(copiedBeforeSubmit, /Quãng đường ước tính.*39,8 km/);

  const [bookingRes] = await Promise.all([
    page.waitForResponse(
      (res) => new URL(res.url()).pathname === "/api/bookings" && res.request().method() === "POST",
    ),
    transferDialog.getByRole("button", { name: "Gửi yêu cầu đặt xe", exact: true }).click(),
  ]);
  assert.equal(bookingRes.status(), 201);
  const bookingBody = await bookingRes.json();
  createdBookingIds.push(bookingBody.id);
  assert.equal((await db.query("SELECT distance_km FROM bookings WHERE id=$1", [bookingBody.id])).rows[0].distance_km, 39.8);

  await expect(transferDialog).toContainText(
    "Đã nhận yêu cầu đặt xe. Nhân viên sẽ liên hệ để xác nhận chuyến và giá cuối cùng.",
  );
  await transferDialog.getByRole("button", { name: /Sao chép thông tin chuyến/ }).click();
  const copiedAfterSubmit = await page.evaluate(() => navigator.clipboard.readText());
  assert.match(copiedAfterSubmit, new RegExp(bookingBody.id));
  await transferDialog.getByRole("button", { name: "Đóng", exact: true }).click();

  // 2. Unpriced transfer route stays on /xe-dua-don and submits unified "Đặt xe" inquiry
  await page.locator("#dropoff-select").click();
  await page.getByRole("option", { name: "Đà Lạt", exact: true }).click();
  await page.locator("#transfer-date").fill("2099-12-11");
  await page.getByLabel("Giờ đón", { exact: true }).fill("08:30");
  assert.equal(new URL(page.url()).pathname, "/xe-dua-don");

  const unpricedDialog = page.locator("#bao-gia-xe");
  await unpricedDialog.waitFor({ state: "visible" });
  await unpricedDialog.locator('input[name="pickupAddress"]').fill("Cổng sân bay Cam Ranh");
  await unpricedDialog.locator('input[name="dropoffAddress"]').fill("Chợ Đà Lạt");
  await unpricedDialog.getByLabel("Họ và tên", { exact: true }).fill("Khách Chờ Báo Giá");
  await unpricedDialog.getByLabel("Số điện thoại", { exact: true }).fill(qaPhone);

  const [inquiryRes] = await Promise.all([
    page.waitForResponse(
      (res) => new URL(res.url()).pathname === "/api/inquiries" && res.request().method() === "POST",
    ),
    unpricedDialog.getByRole("button", { name: "Gửi yêu cầu đặt xe", exact: true }).click(),
  ]);
  assert.equal(inquiryRes.status(), 201);
  const inquiryBody = await inquiryRes.json();
  createdInquiryIds.push(inquiryBody.id);
  const savedInquiry = (
    await db.query(
      "SELECT pickup_address,dropoff_address,vehicle,distance_km FROM travel_inquiries WHERE id=$1",
      [inquiryBody.id],
    )
  ).rows[0];
  assert.equal(savedInquiry.pickup_address, "Cổng sân bay Cam Ranh");
  assert.equal(savedInquiry.dropoff_address, "Chợ Đà Lạt");
  assert.equal(savedInquiry.distance_km, null);
  await expect(unpricedDialog).toContainText(
    "Đã nhận yêu cầu đặt xe. Nhân viên sẽ liên hệ để xác nhận chuyến và giá cuối cùng.",
  );
  await unpricedDialog.getByRole("button", { name: "Đóng", exact: true }).click();

  // Check approved, quote-only and unverified inventory independently of seed data.
  await db.query(
    `INSERT INTO products(id,type,title,location,price,active,supply_verified,price_verified)
     VALUES ($1,'tour','QA approved tour','QA',150000,true,true,true),
            ($2,'tour','QA private draft','QA',210000,true,false,false),
            ($3,'tour','QA tour pending price','QA',123456,true,true,false)`,
    [pricedTourId, hiddenTourId, quoteTourId],
  );
  await page.goto(base + "/tour-hang-ngay");
  await page.locator("body[data-hydrated=true]").waitFor();
  await expect(page.locator(`[data-product-id="${hiddenTourId}"]`)).toHaveCount(0);
  assert.equal((await page.request.get(base + "/api/products/" + hiddenTourId)).status(), 404);
  const quoteCard = page.locator(`article[data-product-id="${quoteTourId}"]`);
  await expect(quoteCard).toBeVisible();
  await expect(quoteCard).not.toContainText("123.456");
  assert.equal((await (await page.request.get(base + "/api/products/" + quoteTourId)).json()).basePrice, null);

  await page.locator(`article[data-product-id="${pricedTourId}"]`).getByRole("button", { name: "Đặt tour", exact: true }).click();
  const tourDialog = page.getByRole("dialog", { name: "Đặt tour", exact: true });
  await tourDialog.waitFor({ state: "visible" });
  await tourDialog.getByLabel("Họ và tên", { exact: true }).fill("Khách Đặt Tour QA");
  await tourDialog.getByLabel("Số điện thoại", { exact: true }).fill(qaPhone);
  await tourDialog.locator('input[name="date"]').fill("2099-12-12");
  await tourDialog.getByRole("radio", { name: "Điện thoại", exact: true }).check();
  await tourDialog.getByRole("radio", { name: "Tự đến điểm hẹn" }).check();
  await tourDialog.getByLabel("Trong đó có trẻ em", { exact: true }).fill("1");
  await expect(tourDialog).toContainText("300.000đ");
  const [tourBookingRes] = await Promise.all([
    page.waitForResponse(
      (res) => new URL(res.url()).pathname === "/api/bookings" && res.request().method() === "POST",
    ),
    tourDialog.getByRole("button", { name: "Gửi yêu cầu đặt tour", exact: true }).click(),
  ]);
  assert.equal(tourBookingRes.status(), 201);
  const tourBookingId = (await tourBookingRes.json()).id;
  createdBookingIds.push(tourBookingId);
  const savedTour = (await db.query("SELECT guests,notes FROM bookings WHERE id=$1", [tourBookingId])).rows[0];
  assert.equal(savedTour.guests, 2);
  assert.match(savedTour.notes, /Điện thoại/);
  assert.match(savedTour.notes, /Tự đến điểm hẹn/);
  assert.match(savedTour.notes, /Trong đó có trẻ em: 1/);
  await expect(tourDialog).toContainText(
    "Đã nhận yêu cầu đặt tour. Nhân viên sẽ liên hệ để xác nhận lịch trình và giá cuối cùng.",
  );
  await tourDialog.getByRole("button", { name: "Đóng", exact: true }).click();

  await page.getByRole("button", { name: "Đặt tour theo yêu cầu", exact: true }).click();
  const customTourDialog = page.getByRole("dialog", { name: "Đặt tour", exact: true });
  await customTourDialog.waitFor({ state: "visible" });
  await customTourDialog.locator('input[name="requestedTour"]').fill("QA private itinerary");
  await customTourDialog.getByLabel("Họ và tên", { exact: true }).fill("Khách Tour Riêng QA");
  await customTourDialog.getByLabel("Số điện thoại", { exact: true }).fill(qaPhone);
  await customTourDialog.locator('input[name="date"]').fill("2099-12-13");
  const [customTourRes] = await Promise.all([
    page.waitForResponse(
      (res) => new URL(res.url()).pathname === "/api/inquiries" && res.request().method() === "POST",
    ),
    customTourDialog.getByRole("button", { name: "Gửi yêu cầu đặt tour", exact: true }).click(),
  ]);
  assert.equal(customTourRes.status(), 201);
  const customTourId = (await customTourRes.json()).id;
  createdInquiryIds.push(customTourId);
  assert.deepEqual(
    (await db.query("SELECT kind,title,status FROM travel_inquiries WHERE id=$1", [customTourId])).rows[0],
    { kind: "tour", title: "QA private itinerary", status: "pending" },
  );
  await customTourDialog.getByRole("button", { name: "Đóng", exact: true }).click();

  // A search must prefill the return leg and car in the inline form.
  const searchTrip = new URLSearchParams({
    pickup: "CXR", dropoff: "NT_CENTER", date: "2099-12-15",
    returnDate: "2099-12-15", departureTime: "10:00", returnTime: "22:00",
  });
  await page.goto(base + "/xe-dua-don?" + searchTrip);
  await page.locator("body[data-hydrated=true]").waitFor();
  await expect(page.locator('[data-veh="4cho"]').first()).toHaveAttribute("aria-pressed","true");
  const searchDialog = page.locator("#bao-gia-xe");
  await expect(searchDialog.locator('input[name="returnDate"]')).toHaveValue("2099-12-15");
  await expect(searchDialog.locator('input[name="returnTime"]')).toHaveValue("22:00");
  await expect(searchDialog).toContainText("550.000đ");
  await searchDialog.locator("summary").click();
  await searchDialog.getByRole("button", { name: /Sao chép thông tin chuyến/ }).click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Xe 4 chỗ/);
  await searchDialog.locator('input[value="one-way"]').check();
  await expect(searchDialog.locator('input[name="returnDate"]')).toHaveCount(0);

  // 4. Mobile 390px overflow + nav check
  await page.setViewportSize({ width: 390, height: 844 });
  for (const mobileRoute of ["/xe-dua-don", "/tour-hang-ngay"]) {
    await page.goto(base + mobileRoute);
    await page.locator("body[data-hydrated=true]").waitFor();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    assert.equal(overflow, false, `${mobileRoute}: mobile overflow`);
  }
  await page.getByRole("button", { name: "Mở menu", exact: true }).click();
  await expect(
    page.getByRole("navigation", { name: "Điều hướng trên điện thoại" }).locator('a[href="/tra-cuu"]'),
  ).toHaveCount(1);

  // 5. Admin: "contacted" status & /admin/cai-dat/telegram (super_admin vs non-super_admin)
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base + "/admin/dang-nhap");
  await page.locator('input[name="username"]').fill(adminUser);
  await page.locator('input[name="password"]').fill(adminPass);
  await page.getByRole("button", { name: /Đăng nhập/ }).click();
  await page.waitForURL("**/admin");

  await page.goto(base + "/admin/dat-cho");
  await page.getByRole("textbox", { name: "Tìm dữ liệu" }).fill(bookingBody.id);
  await page.getByRole("button", { name: "Lọc đơn" }).click();
  await page.locator("tbody tr").first().getByText("Yêu cầu mới").waitFor();
  await page.locator("tbody tr").first().getByRole("button", { name: /Chỉnh sửa/ }).click();
  await page.getByLabel("Ghi chú nội bộ").fill("Đã gọi xác minh điểm đón");
  await page.getByRole("button", { name: "Đánh dấu đã liên hệ", exact: true }).click();
  await page.locator("tbody tr").first().getByText("Đã liên hệ").waitFor();
  assert.equal((await db.query("SELECT internal_notes FROM bookings WHERE id=$1", [bookingBody.id])).rows[0].internal_notes, "Đã gọi xác minh điểm đón");

  await page.goto(base + "/admin/yeu-cau-bao-gia");
  await page.getByRole("textbox", { name: "Tìm dữ liệu" }).fill(inquiryBody.id);
  await page.getByRole("button", { name: "Xử lý", exact: true }).click();
  await expect(page.getByText("Điểm đón: Cổng sân bay Cam Ranh", { exact: true })).toBeVisible();
  await page.getByLabel("Người phụ trách").fill("Điều hành thử");
  await page.getByRole("button", { name: "Đánh dấu đã liên hệ", exact: true }).click();
  await page.getByText("Đã đánh dấu đã liên hệ").waitFor();
  assert.equal((await db.query("SELECT assignee FROM travel_inquiries WHERE id=$1", [inquiryBody.id])).rows[0].assignee, "Điều hành thử");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/admin/cai-dat/telegram");
  await page.locator('input[name="botToken"]').waitFor();
  const adminOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  assert.equal(adminOverflow, false, "/admin/cai-dat/telegram: mobile overflow");

  await page.locator('input[name="botToken"]').fill("123456789:AAHtestSecretToken9876");
  await page.locator('input[name="chatId"]').fill("-100999888777");
  await page.getByRole("button", { name: "Lưu cấu hình", exact: true }).click();
  await page.getByText("Đã lưu cấu hình Telegram.").waitFor();

  await page.reload();
  await expect(page.locator('input[name="botToken"]')).toBeEnabled();
  const placeholder = await page.locator('input[name="botToken"]').getAttribute("placeholder");
  assert.match(placeholder || "", /123456789:AA\*\*\*9876/);
  assert.equal((placeholder || "").includes("testSecretToken"), false);

  const tgGetRes = await page.request.get(base + "/api/admin/telegram");
  assert.equal(tgGetRes.status(), 200);
  const tgJson = await tgGetRes.json();
  assert.equal(tgJson.data.botTokenMasked, "123456789:AA***9876");
  assert.equal(JSON.stringify(tgJson).includes("testSecretToken"), false);

  // Verify non-super_admin cannot access /api/admin/telegram
  const staffId = randomUUID();
  tempUserIds.push(staffId);
  const staffUser = "qa_booking_" + Date.now();
  const staffPass = "QaBookingPass#12345";
  const createStaffRes = await page.request.post(base + "/api/admin/users", {
    data: { username: staffUser, password: staffPass, role: "booking", active: true },
  });
  assert.equal(createStaffRes.status(), 201);
  const createdStaff = (await createStaffRes.json()).data;
  if (createdStaff?.id) tempUserIds.push(createdStaff.id);

  const staffContext = await browser.newContext();
  const staffLogin = await staffContext.request.post(base + "/api/admin/session", {
    data: { username: staffUser, password: staffPass },
  });
  assert.equal(staffLogin.status(), 200);
  const forbiddenRes = await staffContext.request.get(base + "/api/admin/telegram");
  assert.equal(forbiddenRes.status(), 403);
  await staffContext.close();

  assert.deepEqual(pageErrors, []);
  console.log("PASS booking-upgrades E2E (desktop + mobile + admin + telegram)");
} finally {
  if (originalTelegram) {
    await db.query(
      `UPDATE notification_settings
       SET enabled=$1, bot_token=$2, chat_id=$3, thread_id=$4,
           notify_transfers=$5, notify_tours=$6, notify_other=$7,
           updated_at=$8, updated_by=$9
       WHERE id='telegram'`,
      [
        originalTelegram.enabled,
        originalTelegram.bot_token,
        originalTelegram.chat_id,
        originalTelegram.thread_id,
        originalTelegram.notify_transfers,
        originalTelegram.notify_tours,
        originalTelegram.notify_other,
        originalTelegram.updated_at,
        originalTelegram.updated_by,
      ],
    );
  }
  if (createdBookingIds.length) {
    await db.query("DELETE FROM booking_history WHERE booking_id = ANY($1::uuid[])", [
      createdBookingIds,
    ]);
    await db.query("DELETE FROM bookings WHERE id = ANY($1::uuid[])", [createdBookingIds]);
  }
  if (createdInquiryIds.length) {
    await db.query("DELETE FROM travel_inquiries WHERE id = ANY($1::uuid[])", [
      createdInquiryIds,
    ]);
  }
  await db.query("DELETE FROM customers WHERE phone=$1", [qaPhone]);
  await db.query("DELETE FROM products WHERE id=ANY($1::text[])", [[pricedTourId, hiddenTourId, quoteTourId]]);
  if (tempUserIds.length) {
    await db.query("DELETE FROM admin_users WHERE id = ANY($1::uuid[])", [tempUserIds]);
  }
  await db.end();
  await browser.close();
}
