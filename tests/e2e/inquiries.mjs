import assert from "node:assert/strict";
import { chromium } from "playwright";

// This script creates test requests and changes their status.
const base = new URL(process.env.TEST_BASE_URL);
if (
  !["localhost", "127.0.0.1"].includes(base.hostname) ||
  process.env.TEST_DISPOSABLE_DB !== "1"
)
  throw Error("Use a local site connected to a disposable test database.");
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || undefined,
});
try {
  const context = await browser.newContext({
    baseURL: base.origin,
    viewport: { width: 320, height: 760 },
  });
  const api = context.request;
  const login = await api.post("/api/admin/session", {
    data: {
      username: process.env.TEST_ADMIN_USER,
      password: process.env.TEST_ADMIN_PASSWORD,
    },
  });
  assert.equal(login.status(), 200);
  const page = await context.newPage();
  const tomorrow = new Date(Date.now() + 3 * 86400000)
    .toISOString()
    .slice(0, 10);
  const checkout = new Date(Date.now() + 4 * 86400000)
    .toISOString()
    .slice(0, 10);
  for (const type of ["hotel", "transfer", "tour"]) {
    const q = new URLSearchParams({
      type,
      q: "Bãi Dài",
      pickup: "Sân bay Cam Ranh",
      dropoff: "Địa chỉ thử nghiệm",
      date: tomorrow,
      returnDate: checkout,
      departureTime: "21:00",
      returnTime: "10:00",
      guests: "3",
    });
    await page.goto("/yeu-cau?" + q);
    await page.waitForSelector("body[data-hydrated=true]");
    assert.equal(await page.locator("header a[href='/tra-cuu']").count(), 1);
    if (type === "transfer") {
      await page.locator("select[name=vehicle]").selectOption("7cho");
      await page.locator("input[name=bags]").fill("2");
    }
    await page.locator("input[name=name]").fill("Khách thử nghiệm");
    await page.locator("input[name=phone]").fill("0900000001");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    const responsePromise = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/inquiries") && r.request().method() === "POST",
    );
    await page
      .getByRole("button", { name: "Gửi yêu cầu", exact: true })
      .click();
    const response = await responsePromise;
    assert.equal(response.status(), 201);
    const { id } = await response.json();
    if (type === "tour") {
      await page
        .getByRole("heading", {
          name: "Đã nhận yêu cầu đặt tour. Nhân viên sẽ liên hệ để xác nhận lịch trình và giá cuối cùng.",
        })
        .waitFor();
      await page.getByRole("link", { name: /Đặt qua Zalo/ }).waitFor();
    }
    const retry = await api.post("/api/inquiries", {
      data: response.request().postDataJSON(),
    });
    assert.equal((await retry.json()).id, id);
    await page.getByRole("link", { name: "Theo dõi yêu cầu" }).click();
    assert.equal(await page.locator("input[name=id]").inputValue(), id);
    const records = (await (await api.get("/api/admin/inquiries")).json()).data;
    const record = records.find((r) => r.id === id);
    assert.equal(record.guests, 3);
    if (type === "transfer") {
      assert.match(record.details, /Số vali: 2/);
      assert.equal(record.vehicle, "Xe 7 chỗ");
      assert.equal(record.pickup_address, "Sân bay Cam Ranh");
      assert.equal(record.dropoff_address, "Địa chỉ thử nghiệm");
    }
    const edit = {
      id,
      status: "confirmed",
      assignee: "Điều hành thử",
      confirmed_total: 500000,
      availability_checked: false,
      needs_followup: true,
      admin_notes: "Nội bộ thử nghiệm",
    };
    assert.equal(
      (await api.patch("/api/admin/inquiries", { data: edit })).status(),
      400,
    );
    assert.equal(
      (
        await api.patch("/api/admin/inquiries", {
          data: { ...edit, availability_checked: true },
        })
      ).status(),
      200,
    );
    await page.locator("input[name=phone]").fill("0900000001");
    await page.locator("main button[type=submit]").click();
    await page.getByText("Đã xác nhận", { exact: false }).last().waitFor();
    const lookup = await api.get("/api/bookings", {
      params: { phone: "0900000001", id },
    });
    const tracked = await lookup.json();
    assert.equal(tracked.confirmed_total, 500000);
    assert.equal(tracked.admin_notes, undefined);
    assert.equal(
      (
        await api.get("/api/bookings", { params: { phone: "0900000002", id } })
      ).status(),
      404,
    );
    const admin = await context.newPage();
    await admin.goto("/admin/yeu-cau-bao-gia");
    await admin.getByRole("textbox", { name: "Tìm dữ liệu" }).fill(id);
    await admin.getByRole("button", { name: "Xử lý", exact: true }).click();
    await admin.getByText("Mã yêu cầu · " + id).waitFor();
    await admin.close();
    console.log(
      type +
        " inquiry: receipt, retry, admin, confirmation and private lookup passed",
    );
  }
} finally {
  await browser.close();
}
