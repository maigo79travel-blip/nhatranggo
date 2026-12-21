import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";

if (process.env.TEST_DISPOSABLE_DB !== "1")
  throw Error("Use a disposable database for product detail tests.");
const base = process.env.TEST_URL || "http://localhost:3001";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const tag = "details-" + randomUUID();
const hotel = tag + "-hotel",
  hiddenHotel = tag + "-hidden",
  otherHotel = tag + "-other",
  emptyHotel = tag + "-empty",
  tour = tag + "-tour";
const ids = [hotel, hiddenHotel, otherHotel, emptyHotel, tour];
const unverifiedRoom = randomUUID();
const room = randomUUID(),
  hiddenRoom = randomUUID(),
  otherRoom = randomUUID();
let browser;
await db.connect();
try {
  await db.query(
    "UPDATE notification_settings SET enabled=false WHERE id='telegram'",
  );
  for (const id of ids)
    await db.query(
      `INSERT INTO products(id,type,title,description,image,location,price,active,supply_verified,price_verified,featured,position,content)
     VALUES($1,$2,$1,'QA description','/images/figma/hero-beach.png','Nha Trang',100000,$3,true,true,true,-100,$4)`,
      [
        id,
        id === tour ? "tour" : "hotel",
        id !== hiddenHotel,
        id === tour
          ? {
              "tour-itinerary": {
                kind: "text",
                label: "Itinerary",
                value:
                  "08:00 - Meeting\nMeet the guide.\n\n09:00 - Visit\nVisit the island.",
              },
            }
          : id === hotel
            ? {
                "hotel-gallery": {
                  kind: "text",
                  label: "Gallery",
                  value:
                    "/images/73d194e93f20b6c8.jpg\n/images/7a64ee191cb1ce0b.jpg\n/images/fcee2de6d9947a93.jpg\n/images/fc5b18e17a512b93.jpg\njavascript:alert(1)",
                },
                "hotel-services": {
                  kind: "text",
                  label: "Services",
                  value: "Spa\nAirport pickup\nSpa",
                },
              }
            : {},
      ],
    );
  for (const [id, product, active] of [
    [room, hotel, true],
    [hiddenRoom, hotel, false],
    [otherRoom, otherHotel, true],
    [unverifiedRoom, hotel, true],
  ])
    await db.query(
      "INSERT INTO rooms(id,product_id,title,description,image,price,capacity,active,supply_verified,price_verified) VALUES($1,$2,$3,$4,'/images/figma/hero-beach.png',700000,4,$5,$6,$6)",
      [
        id,
        product,
        "QA room " + id,
        "Room description <script>window.__roomXss=true</script>",
        active,
        id !== unverifiedRoom,
      ],
    );
  browser = await launchBrowser();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const go = async (path) => {
    await page.goto(base + path);
    await page.locator("body[data-hydrated=true]").waitFor();
  };
  const clickImage = async (card) => {
    await card.scrollIntoViewIfNeeded();
    const rect = await card.locator("img").first().boundingBox();
    assert.ok(rect);
    await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  };
  const card = (id) => page.locator(`[data-product-id="${id}"]`);

  // Native card links must cover the photo and card body, while the explicit
  // booking buttons remain separate and retain their original quick flow.
  for (const [list, id, detail] of [
    ["/", hotel, "/khach-san/" + hotel],
    ["/", tour, "/tour-hang-ngay/" + tour],
    ["/khach-san", hotel, "/khach-san/" + hotel],
    ["/tour-hang-ngay", tour, "/tour-hang-ngay/" + tour],
  ]) {
    await go(list);
    await clickImage(card(id));
    await expect(page).toHaveURL(
      (url) => url.origin === base && url.pathname === detail,
    );
    await expect(page.locator("h1")).toHaveText(id);
  }
  // Home opens the detail page. The catalog still offers quick booking.
  for (const list of ["/", "/tour-hang-ngay"]) {
    await go(list);
    if (list === "/") {
      await card(tour)
        .getByRole("link", { name: "Đặt tour", exact: true })
        .click();
      await expect(page).toHaveURL(
        base + "/tour-hang-ngay/" + tour + "#dat-tour",
      );
      await expect(page.locator("#dat-tour")).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
    } else {
      await card(tour)
        .getByRole("button", { name: "Đặt tour", exact: true })
        .click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
    }
    for (const selector of ["h3", "[data-sale-price]"]) {
      await go(list);
      const target = card(tour).locator(selector).first();
      await target.scrollIntoViewIfNeeded();
      const rect = await target.boundingBox();
      assert.ok(rect);
      await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await expect(page).toHaveURL(base + "/tour-hang-ngay/" + tour);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  }
  for (const [id, hash] of [
    [hotel, "#gioi-thieu"],
    [tour, "#lich-trinh"],
  ]) {
    await go("/");
    await card(id).locator(`a[href$="${hash}"]`).click();
    await expect(page).toHaveURL(
      (url) => url.hash === hash && url.pathname.endsWith("/" + id),
    );
    if (id === hotel) {
      await expect(page.locator("#gioi-thieu")).toContainText("QA description");
      await expect(page.locator("#dich-vu li")).toHaveText([
        "Spa",
        "Airport pickup",
      ]);
    } else {
      await expect(page.locator("#lich-trinh li")).toHaveCount(2);
    }
  }
  const query = "?date=2099-12-01&returnDate=2099-12-03&guests=3";
  await go("/khach-san?q=" + hotel + "&" + query.slice(1));
  await clickImage(card(hotel));
  await expect(page).toHaveURL(base + "/khach-san/" + hotel + query);
  await expect(page.locator("#hang-phong [data-room-id]")).toHaveCount(2);
  const sections = page
    .locator("main nav")
    .filter({ has: page.locator('a[href="#danh-gia"]') });
  await expect(sections.getByRole("link")).toHaveText([
    "Tổng quan",
    "Phòng",
    "Đánh giá",
  ]);
  await sections.getByText("Đánh giá").click();
  await expect(page.locator("#danh-gia")).toBeVisible();
  await sections.getByText("Phòng", { exact: true }).click();
  await expect(page.locator("main button img")).toHaveCount(5);
  await page.getByRole("button", { name: /Xem tất cả ảnh/ }).click();
  await expect(page.locator("dialog[open] img")).toBeVisible();
  await page.keyboard.press("Escape");
  const stay = page.locator("#hang-phong .stay-filter");
  await stay.locator('[name="returnDate"]').fill("2099-12-04");
  await expect(page.locator("#hang-phong")).toContainText("2.100.000đ");
  await stay.locator('[name="returnDate"]').fill("2099-12-03");
  await expect(page.locator("#hang-phong")).toContainText("1.400.000đ");
  await expect(page.locator(`[data-room-id="${hiddenRoom}"]`)).toHaveCount(0);
  await db.query("UPDATE products SET price_verified=false WHERE id=$1", [
    otherHotel,
  ]);
  const unpricedHotelRooms = (
    await (await page.request.get(base + "/api/products/" + otherHotel)).json()
  ).rooms;
  assert.equal(unpricedHotelRooms[0].price, null);
  const availableRooms = (
    await (await page.request.get(base + "/api/products/" + hotel)).json()
  ).rooms;
  assert.equal(
    availableRooms.find((item) => item.id === unverifiedRoom).price,
    null,
  );
  assert.equal(
    availableRooms.find((item) => item.id === hiddenRoom),
    undefined,
  );
  await clickImage(page.locator(`[data-room-id="${room}"]`));
  await expect(page).toHaveURL(
    base + `/khach-san/${hotel}/phong/${room}` + query,
  );
  await expect(page.locator("main")).toContainText("Room description <script>");
  assert.equal(await page.evaluate(() => window.__roomXss), undefined);
  const roomDetail = page.getByRole("main", {
    name: "QA room " + room,
    exact: true,
  });
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(roomDetail).toContainText("1.400.000");
  await roomDetail
    .getByRole("button", { name: "Gửi yêu cầu đặt phòng", exact: true })
    .click();
  const hotelPage = page.locator(".hotel-request");
  await expect(hotelPage.locator("aside h3")).toHaveText(hotel);
  await hotelPage.getByText("Chỉnh sửa", { exact: true }).click();
  await expect(hotelPage).toBeVisible();
  await expect(hotelPage.getByLabel("Ngày nhận phòng")).toHaveValue(
    "2099-12-01",
  );
  await expect(hotelPage.getByLabel("Ngày trả phòng")).toHaveValue(
    "2099-12-03",
  );
  await expect(hotelPage.getByLabel("Số khách", { exact: true })).toHaveValue(
    "3",
  );
  await expect(hotelPage.locator("[name=roomId] option:checked")).toContainText(
    "QA room " + room,
  );
  await hotelPage
    .getByLabel("Họ và tên", { exact: true })
    .fill("Room details QA");
  await hotelPage
    .getByLabel("Số điện thoại", { exact: true })
    .fill("0901234567");
  await hotelPage
    .getByRole("button", { name: "Gửi yêu cầu đặt phòng", exact: true })
    .click();
  await expect(
    hotelPage.getByText("Mã yêu cầu:", { exact: false }),
  ).toBeVisible();
  const dialog = page.locator("dialog[open]");
  const saved = (
    await db.query(
      "SELECT room_id,unit_price,guests,departure_date::text,return_date::text FROM bookings WHERE product_id=$1",
      [hotel],
    )
  ).rows;
  assert.equal(saved.length, 1);
  assert.deepEqual(saved[0], {
    room_id: room,
    unit_price: 700000,
    guests: 3,
    departure_date: "2099-12-01",
    return_date: "2099-12-03",
  });
  await page.keyboard.press("Escape");

  await go("/tour-hang-ngay?q=" + tour + "&date=2099-12-01&guests=3");
  await clickImage(card(tour));
  await expect(page).toHaveURL(
    base + "/tour-hang-ngay/" + tour + "?date=2099-12-01&guests=3",
  );
  await expect(page.locator("#lich-trinh ol > li")).toHaveCount(2);
  await page
    .locator("#dat-tour")
    .getByRole("button", { name: "Đặt tour", exact: true })
    .click();
  await expect(
    dialog.getByLabel("Ngày khởi hành", { exact: true }),
  ).toHaveValue("2099-12-01");
  await expect(dialog.getByLabel("Số khách", { exact: true })).toHaveValue("3");
  await page.keyboard.press("Escape");

  for (const path of [
    `/khach-san/${hiddenHotel}`,
    `/khach-san/${hotel}/phong/${hiddenRoom}`,
    `/khach-san/${hotel}/phong/${otherRoom}`,
    `/khach-san/${hiddenHotel}/phong/${room}`,
    "/khach-san/missing-hotel",
    `/khach-san/${hotel}/phong/invalid-id`,
  ])
    assert.equal((await page.request.get(base + path)).status(), 404, path);
  await go("/khach-san/" + emptyHotel);
  await expect(page.locator("#hang-phong")).toContainText(
    "Hạng phòng đang được cập nhật",
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      `/khach-san/${hotel}`,
      `/khach-san/${hotel}/phong/${room}`,
      `/tour-hang-ngay/${tour}`,
    ]) {
      await go(path);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${path}: overflow at ${width}`,
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS product details: Home/list/photo navigation, hotel and room pages, itinerary, preserved dates/guests/room selection, booking persistence, XSS escaping, hidden/foreign room 404 and responsive layouts",
  );
} finally {
  await browser?.close();
  await db.query(
    "DELETE FROM booking_history WHERE booking_id IN (SELECT id FROM bookings WHERE product_id=ANY($1::text[]))",
    [ids],
  );
  await db.query("DELETE FROM bookings WHERE product_id=ANY($1::text[])", [
    ids,
  ]);
  await db.query("DELETE FROM rooms WHERE product_id=ANY($1::text[])", [ids]);
  await db.query("DELETE FROM products WHERE id=ANY($1::text[])", [ids]);
  await db.end();
}
