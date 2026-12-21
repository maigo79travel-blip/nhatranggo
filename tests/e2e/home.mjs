import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
import fs from "node:fs/promises";
import pg from "pg";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.env.TEST_URL || "http://localhost:3001";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const tag = "homeqa-" + Date.now(),
  hotelId = tag + "-hotel",
  cityHotelId = tag + "-city-hotel",
  tourId = tag + "-tour",
  comboId = tag + "-combo",
  hiddenComboId = tag + "-hidden-combo",
  articleId = randomUUID(),
  draftId = randomUUID(),
  roomId = randomUUID();
const phone = "09" + Date.now().toString().slice(-8);
let browser;
try {
  await db.query(
    "INSERT INTO products(id,type,title,price,location,active) VALUES($1,'hotel',$2,500000,'Cam Ranh',true),($3,'tour',$4,200000,'Nha Trang',true)",
    [hotelId, tag + " hotel Resort", tourId, tag + " tour"],
  );
  await db.query(
    "UPDATE products SET location='Bãi Dài, Cam Ranh',description='Khách sạn sát biển dành cho gia đình có hồ bơi vô cực',original_price=700000 WHERE id=$1",
    [hotelId],
  );
  await db.query(
    "INSERT INTO products(id,type,title,price,location,active,supply_verified,price_verified) VALUES($1,'hotel',$2,600000,'Nha Trang',true,true,true)",
    [cityHotelId, "City hotel QA " + Date.now()],
  );
  await db.query(
    "INSERT INTO products(id,type,title,price,location,active,featured) VALUES($1,'combo',$1,700000,'Nha Trang',true,true),($2,'combo',$2,500000,'Nha Trang',false,true)",
    [comboId, hiddenComboId],
  );
  await db.query(
    "INSERT INTO rooms(id,product_id,title,price,capacity) VALUES($1,$2,'Phòng bốn khách',750000,4)",
    [roomId, hotelId],
  );
  await db.query(
    "INSERT INTO departures(id,product_id,date) VALUES($1,$2,'2099-12-01')",
    [randomUUID(), tourId],
  );
  await db.query(
    "INSERT INTO articles(id,title,slug,locale,body,status) VALUES($1,$2,$3,'vi','Nội dung bài viết kiểm tra trang chủ.','published'),($4,$5,$6,'vi','Bản nháp kiểm tra.','draft')",
    [
      articleId,
      "Bài kiểm tra Home " + tag,
      tag,
      draftId,
      "Nháp " + tag,
      tag + "-draft",
    ],
  );
  await db.query(
    "UPDATE products SET supply_verified=true,price_verified=true WHERE id=ANY($1::text[])",
    [[hotelId, tourId, comboId, hiddenComboId]],
  );
  await db.query(
    "UPDATE rooms SET supply_verified=true,price_verified=true WHERE id=$1",
    [roomId],
  );
  await db.query(
    "UPDATE departures SET supply_verified=true WHERE product_id=$1",
    [tourId],
  );
  browser = await launchBrowser();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  async function home() {
    await page.goto(base + "/");
    await page.locator("body[data-hydrated=true]").waitFor();
  }
  await home();
  await expect(page.locator("[data-home-benefits] > li")).toHaveCount(4);
  await expect(page.locator("[data-home-service-offer]")).toHaveCount(2);
  await expect(page.locator("[data-home-offer-banner]")).toBeVisible();
  await expect(page.locator("#home-hotels [data-hotel-filter]")).toHaveCount(5);
  const search = page.locator("[data-home-search]");
  await expect(search.locator('[data-service-type="hotel"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // Search buttons, active state, destination matching and correct service type.
  for (const [type, path] of [
    ["hotel", "/khach-san"],
    ["tour", "/tour-hang-ngay"],
    ["combo", "/tour-hang-ngay"],
    ["transfer", "/xe-dua-don"],
  ]) {
    await home();
    await search.locator(`[data-service-type="${type}"]`).click();
    await expect(search.locator('[aria-pressed="true"]')).toHaveCount(1);
    if (type === "transfer") {
      await search.locator("[name=pickup]").fill("CXR");
      await search.locator("[name=dropoff]").fill("NT_CENTER");
    }
    await search.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
    await page.waitForURL(
      (url) => url.pathname === path && url.searchParams.has("type"),
    );
    assert.equal(new URL(page.url()).searchParams.get("type"), type);
    if (type === "transfer") {
      // Transfer searches prefill the inline quote instead of returning cards.
      const form = page.locator("#bao-gia-xe");
      await expect(form.locator("#pickup-select")).toContainText("Cam Ranh");
      await expect(form.locator("#dropoff-select")).toContainText("Nha Trang");
      await expect(form.locator("#route-price")).toContainText("đ");
      continue;
    }
    const serviceIds = await page
      .locator("[data-service-id]")
      .evaluateAll((cards) => cards.map((card) => card.dataset.serviceId));
    assert.ok(
      serviceIds.length > 0,
      `${type}: default region must return matching services`,
    );
    const rows = (
      await db.query("SELECT type FROM products WHERE id=ANY($1::text[])", [
        serviceIds,
      ])
    ).rows;
    assert.ok(rows.every((row) => row.type === type));
  }
  await home();
  await search
    .getByRole("combobox", { name: "Điểm đến hoặc tên dịch vụ", exact: true })
    .fill("cam ranh");
  await search
    .getByRole("combobox", { name: "Điểm đến hoặc tên dịch vụ", exact: true })
    .press("Enter");
  await page.waitForURL("**/khach-san?*");
  const regionIds = await page
    .locator("[data-service-id]")
    .evaluateAll((cards) => cards.map((card) => card.dataset.serviceId));
  assert.ok(regionIds.length > 0);
  await expect(
    page.getByRole("heading", { name: "Tìm khách sạn & resort", exact: true }),
  ).toBeVisible();
  await home();
  await search
    .getByLabel("Ngày nhận phòng", { exact: true })
    .fill("2099-12-01");
  await search.getByLabel("Ngày trả phòng", { exact: true }).fill("2099-11-30");
  await search.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
  assert.equal(new URL(page.url()).pathname, "/");
  assert.equal(
    await search.locator("form").evaluate((form) => form.checkValidity()),
    false,
  );
  // All five hotel filters, reset, scope isolation and selected-state feedback.
  await home();
  const hotels = page.locator("#home-hotels");
  const originalIds = await hotels
    .locator("[data-product-id]")
    .evaluateAll((cards) => cards.map((card) => card.dataset.productId));
  assert.ok(originalIds.includes(hotelId));
  const otherCount =
    (await page.locator("main [data-product-id]").count()) - originalIds.length;
  for (const [filter, present] of [
    ["cam-ranh", hotelId],
    ["nha-trang", cityHotelId],
    ["near-beach", hotelId],
    ["infinity-pool", hotelId],
    ["all", hotelId],
  ]) {
    const trigger = hotels.locator(`[data-hotel-filter="${filter}"]`);
    if (filter !== "all") {
      const [filtered] = await Promise.all([
        page.waitForResponse(
          (response) =>
            new URL(response.url()).searchParams.get("homeFilter") === filter,
        ),
        trigger.click(),
      ]);
      assert.equal(filtered.status(), 200);
      const { data } = await filtered.json();
      assert.ok(data.length <= 6);
      assert.ok(
        data.every((product) => product.type === "hotel" && product.active),
      );
    } else {
      await trigger.click();
    }
    await expect(
      hotels.locator(`[data-product-id="${present}"]`),
    ).toBeVisible();
    await expect(
      hotels.locator(`[data-hotel-filter="${filter}"]`),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      hotels.locator('.hotel-filter[aria-pressed="true"]'),
    ).toHaveCount(1);
    const ids = await hotels
      .locator("[data-product-id]")
      .evaluateAll((cards) => cards.map((card) => card.dataset.productId));
    assert.ok(ids.includes(present), filter);

    assert.equal(
      (await page.locator("main [data-product-id]").count()) - ids.length,
      otherCount,
    );
  }
  assert.deepEqual(
    await hotels
      .locator("[data-product-id]")
      .evaluateAll((cards) => cards.map((card) => card.dataset.productId)),
    originalIds,
  );
  const combos = page.locator("#combo");
  await expect(combos.locator(`[data-product-id="${comboId}"]`)).toBeVisible();
  await expect(
    combos.locator(`[data-product-id="${hiddenComboId}"]`),
  ).toHaveCount(0);
  const wrongFilter = await page.request.get(
    base + "/api/products?type=tour&homeFilter=family",
  );
  assert.equal(wrongFilter.status(), 400);
  // Cards without a published price use the quote flow.
  const cardIds = await page
    .locator("main [data-product-id]")
    .evaluateAll((cards) => cards.map((card) => card.dataset.productId));
  for (const id of cardIds) {
    const card = page.locator(`[data-product-id="${id}"]`);

    const { title, type } = (
      await db.query(
        "SELECT title,type,price_verified,price FROM products WHERE id=$1",
        [id],
      )
    ).rows[0];
    if (type === "tour" || type === "combo") {
      const anchor = type === "combo" ? "#dat-combo" : "#dat-tour";
      await card.locator('a[href$="' + anchor + '"]').click();
      await expect(page).toHaveURL(
        base +
          (type === "combo" ? "/combo/" : "/tour-hang-ngay/") +
          encodeURIComponent(id) +
          anchor,
      );
      await expect(page.locator(anchor)).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page.goBack();
      await expect(card).toBeVisible();
      continue;
    }
    const action = card.getByRole("button", {
      name: /Hỏi phòng trống/i,
    });
    await expect(action).toHaveCount(1);
    await action.click();
    await expect(page).toHaveURL(base + "/khach-san/" + id + "/dat-phong");
    await expect(page.locator(".hotel-request h3")).toHaveText(title);
    await page.goBack();
    await expect(card).toBeVisible();
  }
  // The combo title opens the top of the detail page.
  const comboCard = combos.locator(`[data-product-id="${comboId}"]`);
  await comboCard.getByRole("heading", { level: 3 }).click();
  await expect(page).toHaveURL(base + "/combo/" + comboId);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText(comboId);
  const comboPanel = page.locator("#dat-combo");
  await comboPanel.locator("[name=date]").fill("2099-12-02");
  await comboPanel.locator("input[type=number]").fill("3");
  await comboPanel.locator("button.public-primary-button").click();
  const comboDialog = page.getByRole("dialog", { name: "Yêu cầu đặt combo" });
  await expect(comboDialog.locator("[name=date]")).toHaveValue("2099-12-02");
  await expect(comboDialog.locator("[name=guests]")).toHaveValue("3");
  await expect(
    comboDialog.getByLabel("Trong đó có trẻ em", { exact: true }),
  ).toBeVisible();
  await expect(comboDialog.locator("[name=meeting]")).toHaveCount(2);
  await expect(comboDialog.locator("[name=reply]")).toHaveCount(2);
  await expect(
    comboDialog.getByRole("button", { name: "Gửi yêu cầu đặt combo" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  assert.equal(
    (await page.request.get(base + "/combo/" + hiddenComboId)).status(),
    404,
  );
  await page.goBack();
  await expect(comboCard).toBeVisible();
  // Internal links, suggestions, destination cards and published articles.
  const internal = await page
    .locator("a")
    .evaluateAll((links) => [
      ...new Set(
        links
          .filter(
            (link) =>
              link.href.startsWith(location.origin) &&
              !link.closest("[data-product-id]"),
          )
          .map((link) => link.pathname + link.search + link.hash),
      ),
    ]);
  assert.ok(internal.every((link) => link !== "/#" && link !== "#"));
  for (const path of internal) {
    const response = await page.request.get(base + path);
    assert.equal(response.status(), 200, path);
    if (path.startsWith("/#") && path.length > 2)
      assert.equal(await page.locator(path.slice(1)).count(), 1, path);
  }
  await expect(
    page.locator("#cam-nang").getByText("Nháp " + tag, { exact: true }),
  ).toHaveCount(0);
  await page
    .locator("#cam-nang")
    .getByRole("link", {
      name: new RegExp("Đọc tiếp.*" + tag),
    })
    .click();
  await page.waitForURL("**/blog/" + tag);
  await expect(page.locator("h1")).toHaveText("Bài kiểm tra Home " + tag);
  await home();
  await expect(
    search.getByRole("link", { name: "Resort Bãi Dài Cam Ranh", exact: true }),
  ).toHaveCount(1);
  // Search selections flow into a real booking and the database snapshot.
  await home();
  await search
    .getByRole("combobox", { name: "Điểm đến hoặc tên dịch vụ", exact: true })
    .fill(tag + " hotel Resort");
  await search
    .getByLabel("Ngày nhận phòng", { exact: true })
    .fill("2099-12-01");
  await search.getByLabel("Ngày trả phòng", { exact: true }).fill("2099-12-03");
  await search.getByLabel("Số khách", { exact: true }).fill("3");
  await search.getByRole("button", { name: "Tìm kiếm", exact: true }).click();
  await page.waitForURL("**/khach-san?*");
  await expect(page.locator("[data-service-id]")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Hỏi phòng trống", exact: true })
    .click();
  const dialog = page.locator(".hotel-request");
  await expect(
    dialog.getByLabel("Ngày nhận phòng", { exact: true }),
  ).toHaveValue("2099-12-01");
  await expect(
    dialog.getByLabel("Ngày trả phòng", { exact: true }),
  ).toHaveValue("2099-12-03");
  await expect(dialog.getByLabel("Số khách", { exact: true })).toHaveValue("3");
  await dialog
    .getByLabel("Họ và tên", { exact: true })
    .fill("Kiểm tra nút Home");
  await dialog.getByLabel("Số điện thoại", { exact: true }).fill(phone);
  await dialog.locator("[name=roomId]").selectOption({ index: 1 });
  await dialog
    .getByRole("button", { name: "Gửi yêu cầu đặt phòng", exact: true })
    .click();
  await expect(dialog.getByRole("status").last()).toContainText("Mã yêu cầu:");
  const booking = (
    await db.query(
      "SELECT return_date::text,departure_date::text,guests,unit_price FROM bookings WHERE product_id=$1",
      [hotelId],
    )
  ).rows[0];
  assert.deepEqual(booking, {
    return_date: "2099-12-03",
    departure_date: "2099-12-01",
    guests: 3,
    unit_price: 750000,
  });
  // Category-specific filters retain booking fields and work with browser history.
  await page.goto(
    base +
      "/khach-san?q=" +
      tag +
      "&date=2099-12-01&returnDate=2099-12-03&guests=3",
  );
  await page.locator("body[data-hydrated=true]").waitFor();
  await page.evaluate(() => {
    window.__filterToken = "client-filter";
  });
  const serviceFilter = page.getByRole("form", {
    name: "Lọc dịch vụ",
    exact: true,
  });
  await serviceFilter
    .getByRole("combobox", { name: "Từ khóa", exact: true })
    .fill("zzzz-khong-co-ket-qua");
  await serviceFilter
    .getByRole("button", { name: "Lọc dịch vụ", exact: true })
    .click();
  await page.waitForURL(
    (url) => url.searchParams.get("q") === "zzzz-khong-co-ket-qua",
  );
  await expect(page.locator("[data-service-id]")).toHaveCount(0);
  for (const [name, value] of Object.entries({
    date: "2099-12-01",
    returnDate: "2099-12-03",
    guests: "3",
  }))
    assert.equal(new URL(page.url()).searchParams.get(name), value);
  assert.equal(
    await page.evaluate(() => window.__filterToken),
    "client-filter",
  );
  await page.goBack();
  await expect(
    serviceFilter.getByRole("combobox", { name: "Từ khóa", exact: true }),
  ).toHaveValue(tag);
  await expect(page.locator("[data-service-id]")).toHaveAttribute(
    "data-service-id",
    hotelId,
  );

  await page.goto(base + "/khach-san?q=" + tag + "&guests=5");
  await expect(page.locator("[data-service-id]")).toHaveCount(0);
  await expect(page.getByText(/Chưa có dịch vụ phù hợp/)).toBeVisible();
  await page.getByRole("link", { name: "Xóa bộ lọc", exact: true }).click();
  await page.waitForURL("**/khach-san");
  await expect(page.locator("main [data-product-id]").first()).toBeVisible();

  await page.goto(base + "/tour-hang-ngay?q=" + tag + "&date=2099-12-02");
  await expect(page.locator("[data-service-id]")).toHaveCount(0);
  await page.goto(base + "/tour-hang-ngay?q=" + tag + "&date=2099-12-01");
  await expect(page.locator("[data-service-id]")).toHaveAttribute(
    "data-service-id",
    tourId,
  );

  for (const [legacy, target] of [
    ["/dich-vu", "/"],
    ["/dich-vu?type=hotel&q=Bãi%20Dài", "/khach-san"],
    ["/dich-vu?type=combo", "/tour-hang-ngay"],
    ["/dich-vu?type=transfer", "/xe-dua-don"],
  ]) {
    const response = await page.request.get(base + legacy, { maxRedirects: 0 });
    assert.equal(response.status(), 308);
    const location = new URL(response.headers().location, base);
    assert.equal(location.pathname, target);
    assert.equal(
      location.searchParams.get("q"),
      new URL(legacy, base).searchParams.get("q"),
    );
    assert.equal(
      location.searchParams.get("type"),
      new URL(legacy, base).searchParams.get("type"),
    );
  }
  await fs.mkdir("test-results/home", { recursive: true });
  for (const width of [1920, 1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await home();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
      `Home overflow ${width}`,
    );
    await search.locator('[data-service-type="combo"]').click();
    await expect(search.locator('[data-service-type="combo"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await hotels.locator('[data-hotel-filter="cam-ranh"]').click();
    await expect(
      hotels.locator(`[data-product-id="${hotelId}"]`),
    ).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    if (width === 1440 || width === 390)
      await page.screenshot({ path: `test-results/home/after-${width}.png` });
  }
  assert.deepEqual(errors, []);
  console.log(
    `PASS Home: 4 search types, Enter, date validation, verified hotel filters, ${cardIds.length} booking buttons, ${internal.length} internal links, destinations, CMS articles, booking prefill/persistence, category routes, legacy redirects, filter state/history without reload, empty/reset, capacity/departure filters and 5 responsive widths`,
  );
} finally {
  if (browser) await browser.close();
  await db.query(
    "DELETE FROM booking_history WHERE booking_id IN(SELECT id FROM bookings WHERE product_id=ANY($1::text[]))",
    [[hotelId, tourId]],
  );
  await db.query("DELETE FROM bookings WHERE product_id=ANY($1::text[])", [
    [hotelId, tourId],
  ]);
  await db.query("DELETE FROM rooms WHERE product_id=$1", [hotelId]);
  await db.query("DELETE FROM departures WHERE product_id=$1", [tourId]);
  await db.query("DELETE FROM products WHERE id=ANY($1::text[])", [
    [hotelId, cityHotelId, tourId, comboId, hiddenComboId],
  ]);
  await db.query("DELETE FROM customers WHERE phone=$1", [phone]);
  await db.query("DELETE FROM articles WHERE id=ANY($1::uuid[])", [
    [articleId, draftId],
  ]);
  await db.end();
}
