import { launchBrowser } from "./browser.mjs";
import { request, expect } from "@playwright/test";
import fs from "node:fs/promises";
import pg from "pg";
import sharp from "sharp";
import assert from "node:assert/strict";
const baseURL = process.env.TEST_URL || "http://localhost:3001";
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const credentials = process.env.TEST_ADMIN_USER && process.env.TEST_ADMIN_PASSWORD
  ? ""
  : await fs.readFile(".local/admin-access.txt", "utf8");
const username = process.env.TEST_ADMIN_USER || credentials.match(/^Username: (.+)$/m)[1];
const password = process.env.TEST_ADMIN_PASSWORD || credentials.match(/^Password: (.+)$/m)[1];
const anonymous = await request.newContext({ baseURL }),
  admin = await request.newContext({ baseURL });
const stamp = Date.now().toString(),
  tag = "modules-qa-" + stamp,
  phone = "09" + stamp.slice(-8);
const created = {};
let browser;
const resources = [
  "articles",
  "categories",
  "customers",
  "partners",
  "destinations",
  "routes",
  "rooms",
  "departures",
  "requests",
  "contacts",
  "pages",
  "translations",
  "users",
];
async function call(client, method, path, data, expected = 200) {
  const response = await client.fetch(path, { method, data });
  const body = await response.json();
  assert.equal(
    response.status(),
    expected,
    `${method} ${path}: ${JSON.stringify(body)}`,
  );
  return body;
}
async function create(resource, data) {
  const result = await call(admin, "POST", "/api/admin/" + resource, data, 201);
  (created[resource] ??= []).push(result.data.id);
  return result.data;
}
try {
  for (const resource of resources)
    assert.equal((await anonymous.get("/api/admin/" + resource)).status(), 401);
  await call(admin, "POST", "/api/admin/session", { username, password });
  const image = await sharp({
    create: {
      width: 17,
      height: 17,
      channels: 3,
      background: "#" + stamp.slice(-6),
    },
  })
    .png()
    .toBuffer();
  const uploaded = await admin.post("/api/admin/media", {
    data: image,
    headers: { "Content-Type": "image/png" },
  });
  assert.equal(uploaded.status(), 201);
  const { url: imageUrl } = await uploaded.json();
  assert.match(imageUrl, /^\/api\/media\/[a-f0-9]{64}$/);
  created.image = imageUrl.split("/").at(-1);
  const downloaded = await anonymous.get(imageUrl);
  assert.equal(downloaded.status(), 200);
  assert.equal(downloaded.headers()["content-type"], "image/webp");
  assert.equal((await sharp(await downloaded.body()).metadata()).width, 17);
  const category = await create("categories", {
    title: tag,
    slug: tag,
    active: true,
  });
  let article = await create("articles", {
    title: tag,
    slug: tag,
    locale: "vi",
    category_id: category.id,
    excerpt: "Bài kiểm tra module",
    body: `## Nội dung\n\n**Bài viết** có ảnh và liên kết.\n\n![Ảnh kiểm thử](${imageUrl})`,
    image: imageUrl,
    status: "draft",
  });
  assert.equal((await anonymous.get("/blog/" + tag)).status(), 404);
  article = (
    await call(admin, "PATCH", "/api/admin/articles", {
      ...article,
      status: "published",
    })
  ).data;
  assert.ok((await (await anonymous.get("/blog/" + tag)).text()).includes(tag));
  assert.ok(
    (await (await anonymous.get("/blog?category=" + tag)).text()).includes(tag),
  );
  const page = await create("pages", {
    title: "Chính sách " + tag,
    slug: tag,
    locale: "vi",
    body: "Thông tin chính sách để kiểm tra.",
    status: "published",
  });
  assert.ok(
    (await (await anonymous.get("/thong-tin/" + page.slug)).text()).includes(
      "Thông tin chính sách",
    ),
  );
  assert.ok(
    (await (await anonymous.get("/")).text()).includes(
      "/thong-tin/" + page.slug,
    ),
  );
  const destination = await create("destinations", {
    name: tag,
    code: "QA" + stamp,
    active: true,
  });
  const destinations = (await call(admin, "GET", "/api/admin/destinations"))
    .data;
  const pickup = destinations.find((d) => d.code === "CXR");
  const route = await create("routes", {
    title: tag,
    pickup_id: pickup.id,
    dropoff_id: destination.id,
    active: true,
  });
  assert.equal(route.code, pickup.code + "_" + destination.code);
  await call(
    admin,
    "POST",
    "/api/admin/fares",
    { route: route.code, vehicle: "4cho", price: 987000 },
    201,
  );
  const quote = await call(
    anonymous,
    "GET",
    `/api/fares?pickup=${pickup.code}&dropoff=${destination.code}&vehicle=4cho`,
  );
  assert.equal(quote.price, 987000);
  const fare = { route: route.code, vehicle: "4cho", price: 988000 };
  const quotePath = `/api/fares?pickup=${pickup.code}&dropoff=${destination.code}&vehicle=4cho`;
  const transferResults = `/api/products?type=transfer&q=${encodeURIComponent(tag)}`;
  const transferDetails = `/api/products/${quote.productId}`;
  assert.equal(route.category, "airport");
  await call(anonymous, "DELETE", "/api/admin/fares", fare, 401);
  await call(admin, "POST", "/api/admin/fares", fare, 409);
  await call(admin, "PATCH", "/api/admin/fares", fare);
  assert.equal((await call(anonymous, "GET", quotePath)).price, fare.price);
  const list = await call(anonymous, "GET", transferResults);
  assert.deepEqual(
    list.data.map(({ id, price }) => ({ id, price })),
    [{ id: quote.productId, price: fare.price }],
  );
  assert.equal(Object.hasOwn(list.data[0], "partner_id"), false);
  await call(anonymous, "GET", "/api/products?limit=101", undefined, 400);
  await call(anonymous, "GET", quotePath + "&vehicle=invalid", undefined, 400);
  assert.ok((await (await anonymous.get("/xe-dua-don")).text()).includes(tag));

  const renamed = `${tag} route-updated`;
  await call(admin, "PATCH", "/api/admin/routes", {
    ...route,
    title: renamed,
    active: false,
  });
  assert.deepEqual((await call(anonymous, "GET", transferResults)).data, []);
  await call(anonymous, "GET", quotePath, undefined, 404);
  await call(anonymous, "GET", transferDetails, undefined, 404);
  assert.ok(
    !(await (await anonymous.get("/xe-dua-don")).text()).includes(renamed),
  );

  await call(admin, "PATCH", "/api/admin/routes", {
    ...route,
    title: renamed,
    active: true,
  });
  assert.ok(
    (await (await anonymous.get("/xe-dua-don")).text()).includes(renamed),
  );
  assert.ok(
    (await call(anonymous, "GET", transferResults)).data[0].title.startsWith(
      renamed,
    ),
  );

  await call(admin, "DELETE", "/api/admin/fares", {
    route: route.code,
    vehicle: "4cho",
  });
  await call(anonymous, "GET", quotePath, undefined, 404);
  await call(anonymous, "GET", transferDetails, undefined, 404);
  assert.equal(
    (
      await db.query("SELECT active FROM products WHERE id=$1", [
        quote.productId,
      ])
    ).rows[0].active,
    false,
  );
  await call(admin, "POST", "/api/admin/fares", fare, 201);
  assert.equal((await call(anonymous, "GET", quotePath)).price, fare.price);
  await call(
    admin,
    "DELETE",
    "/api/admin/products",
    { id: quote.productId },
    404,
  );
  assert.equal((await call(anonymous, "GET", quotePath)).price, fare.price);
  const homeHtml = await (await anonymous.get("/")).text();
  assert.ok(!homeHtml.includes(quote.productId));
  assert.ok(!homeHtml.includes("hotels.text-046"));
  console.log(
    "PASS public route and fare creation, update, hiding, reactivation, API validation and scoped Home payload",
  );

  const partner = await create("partners", {
    name: tag,
    kind: "driver",
    phone,
    email: "qa@example.test",
    notes: "",
    active: true,
  });
  const product = (
    await call(
      admin,
      "POST",
      "/api/admin/products",
      { title: tag, type: "hotel" },
      201,
    )
  ).data;
  created.products = [product.id];
  const published = (
    await call(admin, "PATCH", "/api/admin/products", {
      ...product,
      price: 500000,
      supply_verified: true,
      price_verified: true,
      original_price: null,
      destination_id: destination.id,
      partner_id: null,
      active: true,
    })
  ).data;
  assert.ok(
    (
      await (
        await anonymous.get("/khach-san?destination=" + destination.id)
      ).text()
    ).includes(tag),
  );
  const room = await create("rooms", {
    product_id: product.id,
    title: tag,
    price: 750000,
    supply_verified: true,
    price_verified: true,
    capacity: 4,
    active: true,
  });
  await call(
    admin,
    "POST",
    "/api/admin/departures",
    { product_id: product.id, date: "2099-12-01", active: true },
    400,
  );
  const tour = (
    await call(
      admin,
      "POST",
      "/api/admin/products",
      { title: tag + " tour", type: "tour" },
      201,
    )
  ).data;
  created.products.push(tour.id);
  await call(admin, "PATCH", "/api/admin/products", {
    ...tour,
    price: 250000,
    supply_verified: true,
    price_verified: true,
    original_price: null,
    active: true,
  });
  const departure = await create("departures", {
    product_id: tour.id,
    date: "2099-12-01",
    supply_verified: true,
    notes: "Lịch trình QA",
    active: true,
    capacity: 3,
    price_override: 325000,
  });
  await call(
    anonymous,
    "POST",
    "/api/bookings",
    { productId: tour.id, name: tag, phone, date: "2099-12-02", guests: 2 },
    400,
  );
  const posted = await call(anonymous, "GET", "/api/products/" + tour.id);
  assert.equal(posted.tourScheduled, true);
  assert.deepEqual(posted.departures, [
    {
      id: departure.id,
      date: "2099-12-01",
      price_override: 325000,
      remaining_seats: 3,
    },
  ]);
  const catalog = `/api/products?type=tour&q=${encodeURIComponent(tour.title)}&date=2099-12-01`;
  assert.equal((await call(anonymous, "GET", catalog)).data[0].price, 325000);
  assert.deepEqual(
    (await call(anonymous, "GET", catalog + "&guests=4")).data,
    [],
  );
  await call(admin, "POST", "/api/admin/departures", departure, 409);
  const batch = await call(
    admin,
    "POST",
    "/api/admin/departures",
    {
      product_id: tour.id,
      date: "2099-12-01",
      end_date: "2099-12-03",
      supply_verified: true,
      capacity: 8,
      active: true,
    },
    201,
  );
  assert.equal(batch.saved, 2);
  assert.equal(batch.skipped, 1);
  const clone = (
    await call(
      admin,
      "POST",
      "/api/admin/products",
      {
        title: "Bản sao tour " + tag,
        type: "tour",
        cloneId: tour.id,
      },
      201,
    )
  ).data;
  created.products.push(clone.id);
  assert.equal(clone.active, false);
  assert.equal(
    (await call(admin, "GET", "/api/admin/departures?tour=" + clone.id)).data
      .length,
    0,
  );
  await call(
    admin,
    "POST",
    "/api/admin/products",
    {
      title: "Bản sao sai loại " + tag,
      type: "hotel",
      cloneId: tour.id,
    },
    404,
  );

  const seatsRequest = {
    productId: tour.id,
    date: departure.date,
    guests: 2,
    name: tag,
    phone,
  };
  const concurrent = await Promise.all(
    [seatsRequest, seatsRequest].map((data) =>
      anonymous.post("/api/bookings", { data }),
    ),
  );
  assert.deepEqual(
    concurrent.map((response) => response.status()).sort(),
    [201, 409],
  );
  const first = await concurrent
    .find((response) => response.status() === 201)
    .json();
  const tourBooking = await call(
    anonymous,
    "GET",
    `/api/bookings?id=${first.id}&phone=${phone}`,
  );
  assert.equal(tourBooking.unit_price, 325000);
  assert.deepEqual(
    (await call(anonymous, "GET", catalog + "&guests=2")).data,
    [],
  );
  await call(
    admin,
    "PATCH",
    "/api/admin/departures",
    { ...departure, capacity: 1 },
    409,
  );
  await call(
    admin,
    "PATCH",
    "/api/admin/departures",
    { ...departure, date: "2099-12-08" },
    409,
  );
  const edited = (
    await call(admin, "PATCH", "/api/admin/departures", {
      ...departure,
      price_override: 350000,
    })
  ).data;
  await call(
    admin,
    "PATCH",
    "/api/admin/departures",
    { ...departure, price_override: 330000 },
    409,
  );
  assert.equal(
    (
      await call(
        anonymous,
        "GET",
        `/api/bookings?id=${first.id}&phone=${phone}`,
      )
    ).unit_price,
    325000,
  );

  await call(admin, "PATCH", "/api/admin/bookings", {
    id: first.id,
    status: "cancelled",
  });
  const replacement = await call(
    anonymous,
    "POST",
    "/api/bookings",
    { ...seatsRequest, guests: 3 },
    201,
  );
  await call(
    admin,
    "PATCH",
    "/api/admin/bookings",
    { id: first.id, status: "pending" },
    409,
  );
  await call(admin, "PATCH", "/api/admin/bookings", {
    id: replacement.id,
    status: "cancelled",
  });
  const inventory = await call(
    admin,
    "GET",
    "/api/admin/departures?tour=" + tour.id,
  );
  assert.equal(inventory.data.length, 3);
  assert.equal(inventory.data[0].revision, edited.revision);
  for (const row of inventory.data)
    await call(admin, "DELETE", "/api/admin/departures", {
      id: row.id,
      revision: row.revision,
    });
  assert.deepEqual(
    (await call(anonymous, "GET", "/api/products/" + tour.id)).departures,
    [],
  );
  assert.deepEqual((await call(anonymous, "GET", catalog)).data, []);
  await call(anonymous, "POST", "/api/bookings", seatsRequest, 400);
  console.log(
    "PASS tour operations: batch scheduling, cloning, date pricing, concurrent seats, cancellation, stale edit and closed schedule",
  );
  await call(
    anonymous,
    "POST",
    "/api/bookings",
    {
      productId: published.id,
      name: tag,
      phone,
      date: "2099-12-01",
      guests: 2,
    },
    400,
  );
  const booking = await call(
    anonymous,
    "POST",
    "/api/bookings",
    {
      productId: product.id,
      roomId: room.id,
      name: tag,
      phone,
      date: "2099-12-01",
      returnDate: "2099-12-03",
      guests: 2,
    },
    201,
  );
  created.booking = booking.id;
  const snapshot = (
    await db.query("SELECT unit_price,status FROM bookings WHERE id=$1", [
      booking.id,
    ])
  ).rows[0];
  assert.equal(snapshot.unit_price, 750000);
  assert.equal(snapshot.status, "pending");
  assert.equal(
    (
      await anonymous.get(`/api/bookings?id=${booking.id}&phone=0900000000`)
    ).status(),
    404,
  );
  assert.equal(
    (
      await call(
        anonymous,
        "GET",
        `/api/bookings?id=${booking.id}&phone=${phone}`,
      )
    ).status,
    "pending",
  );
  await call(admin, "PATCH", "/api/admin/bookings", {
    id: booking.id,
    status: "confirmed",
    assignee: username,
    availability_checked: true,
    confirmed_total: 1500000,
    partner_id: partner.id,
    internal_notes: "Phân tài xế QA",
  });
  await call(admin, "PATCH", "/api/admin/bookings", {
    id: booking.id,
    status: "completed",
    confirmed_total: 1500000,
    partner_id: partner.id,
    internal_notes: "Hoàn tất QA",
  });
  assert.equal(
    (await call(admin, "GET", "/api/admin/bookings?history=" + booking.id)).data
      .length,
    3,
  );
  await call(admin, "DELETE", "/api/admin/bookings", { id: booking.id }, 400);
  assert.ok(
    (await (await admin.get("/api/admin/booking-export")).text()).includes(
      booking.id,
    ),
  );
  assert.ok(
    (await call(admin, "GET", "/api/admin/customers")).data.some(
      (c) => c.phone === phone,
    ),
  );
  const matching = await call(
    admin,
    "GET",
    `/api/admin/bookings?page=1&q=${booking.id}&status=completed&type=hotel&from=2099-12-01&to=2099-12-01`,
  );
  assert.equal(matching.total, 1);
  assert.equal(matching.data[0].id, booking.id);
  assert.equal(matching.data[0].room_title, room.title);
  const excluded = await call(
    admin,
    "GET",
    `/api/admin/bookings?page=1&q=${booking.id}&status=cancelled`,
  );
  assert.equal(excluded.total, 0);
  const withoutPage = await call(
    admin,
    "GET",
    `/api/admin/bookings?q=${booking.id}&status=completed&type=hotel`,
  );
  assert.equal(withoutPage.total, 1);
  assert.equal(withoutPage.page, 1);
  assert.equal(withoutPage.data[0].id, booking.id);
  await call(
    admin,
    "GET",
    "/api/admin/bookings?from=2099-12-02&to=2099-12-01",
    undefined,
    400,
  );
  const workbook = await admin.get(
    `/api/admin/booking-export?format=xlsx&q=${booking.id}`,
  );
  assert.equal(workbook.status(), 200);
  assert.match(workbook.headers()["content-disposition"], /bookings\.xlsx/);
  assert.equal(
    (await workbook.body()).subarray(0, 4).toString("hex"),
    "504b0304",
  );
  const requestData = {
    name: tag,
    phone,
    email: "qa@example.test",
    airport: "Cam Ranh",
    arrival_at: "2099-12-01T10:00:00+07:00",
    nationality: "VN",
  };
  const fastTrack = await call(
    anonymous,
    "POST",
    "/api/requests",
    { ...requestData, kind: "fast-track" },
    201,
  );
  created.requests = [fastTrack.id];
  await call(
    anonymous,
    "POST",
    "/api/requests",
    { ...requestData, kind: "evisa" },
    400,
  );
  const retiredPage = await anonymous.get("/e-visa", { maxRedirects: 0 });
  assert.equal(retiredPage.status(), 307);
  assert.equal(retiredPage.headers().location, "/fast-track?via=legacy");
  const retired = (
    await db.query(
      "INSERT INTO service_requests(id,kind,name,phone,email,airport,arrival_at,nationality) VALUES(gen_random_uuid(),'evisa',$1,$2,$3,$4,$5,$6) RETURNING id",
      [
        requestData.name,
        requestData.phone,
        requestData.email,
        requestData.airport,
        requestData.arrival_at,
        requestData.nationality,
      ],
    )
  ).rows[0];
  created.requests.push(retired.id);
  const handled = await call(admin, "PATCH", "/api/admin/requests", {
    ...requestData,
    id: fastTrack.id,
    kind: "fast-track",
    status: "confirmed",
    notes: "Đã xác nhận với khách",
  });
  assert.equal(handled.data.status, "confirmed");
  await call(
    admin,
    "PATCH",
    "/api/admin/requests",
    {
      ...requestData,
      id: retired.id,
      kind: "fast-track",
      status: "pending",
    },
    404,
  );
  await call(admin, "GET", "/api/admin/requests?kind=fast-track");
  await call(admin, "GET", "/api/admin/requests?kind=evisa", undefined, 400);
  assert.equal(
    (
      await db.query("SELECT kind FROM service_requests WHERE id=$1", [
        retired.id,
      ])
    ).rows[0].kind,
    "evisa",
  );
  const contact = await call(
    anonymous,
    "POST",
    "/api/contact",
    {
      name: tag,
      phone,
      email: "qa@example.test",
      subject: tag,
      message: "Yêu cầu hỗ trợ từ bài kiểm tra module.",
    },
    201,
  );
  created.contacts = [contact.id];
  await call(
    anonymous,
    "POST",
    "/api/contact",
    { name: tag, email: "invalid", subject: tag, message: "Nội dung kiểm tra" },
    400,
  );
  const translation = await create("translations", {
    entity: "product",
    entity_key: product.id,
    locale: "en",
    value: { title: "Translated " + tag },
  });
  assert.ok(translation.id);
  await call(anonymous, "POST", "/api/locale", { locale: "en" });
  const translated = await (
    await anonymous.get("/khach-san?destination=" + destination.id)
  ).text();
  assert.ok(translated.includes(published.title));
  assert.ok(translated.includes("Translated " + tag));
  assert.ok(translated.includes('lang="en"'));
  await call(anonymous, "POST", "/api/locale", { locale: "vi" });
  for (const role of ["booking", "editor"]) {
    const account = await create("users", {
      username: tag + "-" + role,
      password: "ModuleQA!" + stamp,
      role,
      active: true,
    });
    assert.equal(account.password_hash, undefined);
    const context = await request.newContext({ baseURL });
    await call(context, "POST", "/api/admin/session", {
      username: account.username,
      password: "ModuleQA!" + stamp,
    });
    assert.equal((await context.get("/api/admin/users")).status(), 403);
    const blocked = await context.get("/admin/phan-quyen");
    assert.ok((await blocked.text()).includes("Không tìm thấy trang"));
    const permitted = await context.get(
      "/admin/" + (role === "booking" ? "dat-cho" : "bai-viet"),
    );
    assert.equal(permitted.status(), 200);

    assert.equal(
      (
        await context.get(
          "/api/admin/" + (role === "booking" ? "bookings" : "articles"),
        )
      ).status(),
      200,
    );
    assert.equal(
      (
        await context.get(
          "/api/admin/" + (role === "booking" ? "articles" : "bookings"),
        )
      ).status(),
      403,
    );
    assert.equal(
      (
        await context.patch("/api/admin/products", { data: { id: product.id } })
      ).status(),
      role === "booking" ? 403 : 400,
    );
    await context.dispose();
  }
  const current = (await call(admin, "GET", "/api/admin/session")).user;
  await call(
    admin,
    "PATCH",
    "/api/admin/users",
    {
      id: current.id,
      username: current.username,
      role: "editor",
      active: true,
    },
    400,
  );
  assert.equal((await anonymous.get("/api/favorites")).status(), 404);
  for (const path of ["/admin/tour/them-moi", "/admin/khach-san/them-moi"]) {
    const protectedPage = await anonymous.get(path, { maxRedirects: 0 });
    assert.equal(protectedPage.status(), 307);
    const login = new URL(protectedPage.headers().location, baseURL);
    assert.equal(login.pathname, "/admin/dang-nhap");
    assert.equal(login.searchParams.get("next"), path);
  }
  await call(
    admin,
    "GET",
    "/api/admin/products?" +
      new URLSearchParams({ type: "hotel", template: tour.id }),
    undefined,
    404,
  );
  assert.equal(
    (
      await anonymous.post("/api/subscribe", {
        data: { email: "x@example.test" },
      })
    ).status(),
    404,
  );
  console.log(
    "PASS module APIs: CRUD, publication, destinations/routes/fares, rooms/departures, bookings/history/export, CRM, requests/contact, translation, 3 roles and removed modules",
  );
  browser = await launchBrowser();
  const context = await browser.newContext({
    storageState: await admin.storageState(),
    viewport: { width: 1440, height: 1000 },
  });
  const ui = await context.newPage();
  ui.setDefaultTimeout(10000);
  await ui.goto(baseURL + "/admin/phan-quyen");
  await ui.getByRole("link", { name: "Thêm nhân viên" }).click();
  const staffForm = ui.locator("main form");
  await expect(ui).toHaveURL(/\/admin\/phan-quyen\/them-moi$/);
  await expect(ui.getByRole("dialog")).toHaveCount(0);
  await staffForm.getByLabel("Tên đăng nhập").fill(tag + "-staff");
  const staffPassword = "StaffQA!" + stamp;
  await staffForm
    .getByLabel("Mật khẩu (để trống khi không đổi)")
    .fill(staffPassword);
  await staffForm.getByLabel("Khách sạn và loại phòng").check();
  await staffForm.getByLabel("Bài viết và chuyên mục").check();
  const [savedStaff] = await Promise.all([
    ui.waitForResponse(
      (res) =>
        res.url().endsWith("/api/admin/users") &&
        res.request().method() === "POST",
    ),
    staffForm
      .getByRole("button", { name: "Lưu thay đổi", exact: true })
      .click(),
  ]);
  assert.equal(savedStaff.status(), 201);
  const staff = (await savedStaff.json()).data;
  created.users.push(staff.id);
  assert.equal(staff.role, "staff");
  assert.deepEqual(staff.permissions.sort(), ["articles", "hotel"]);
  const staffClient = await request.newContext({ baseURL });
  await call(staffClient, "POST", "/api/admin/session", {
    username: staff.username,
    password: staffPassword,
  });
  const staffBrowser = await browser.newContext({
    storageState: await staffClient.storageState(),
  });
  try {
    const staffPage = await staffBrowser.newPage();
    await staffPage.goto(baseURL + "/admin");
    const menu = staffPage.getByRole("navigation", {
      name: "Điều hướng quản trị",
    });
    await expect(
      menu.getByRole("link", { name: "Khách sạn", exact: true }),
    ).toBeVisible();
    await expect(
      menu.getByRole("link", { name: "Blog & Tin tức", exact: true }),
    ).toBeVisible();
    await expect(
      menu.getByRole("link", { name: "Tour du lịch", exact: true }),
    ).toHaveCount(0);
    await menu.getByRole("link", { name: "Khách sạn", exact: true }).click();
    await staffPage.getByRole("link", { name: "Thêm khách sạn" }).click();
    await expect(
      staffPage.getByLabel("Tên khách sạn", { exact: true }),
    ).toBeVisible();
    for (const path of [
      "/admin/tour",
      "/admin/tour/them-moi",
      "/admin/phan-quyen/them-moi",
    ]) {
      await staffPage.goto(baseURL + path);
      await expect(
        staffPage.getByText("Không tìm thấy trang", { exact: true }),
      ).toBeVisible();
    }
    const catalog = await call(staffClient, "GET", "/api/admin/products");
    assert.ok(
      catalog.data.length && catalog.data.every((row) => row.type === "hotel"),
    );
    await call(staffClient, "GET", "/api/admin/rooms");
    await call(staffClient, "GET", "/api/admin/articles");
    await call(
      staffClient,
      "GET",
      "/api/admin/products?type=tour",
      undefined,
      403,
    );
    await call(staffClient, "GET", "/api/admin/users", undefined, 403);
    await call(staffClient, "GET", "/api/admin/bookings", undefined, 403);
    await call(staffClient, "GET", "/api/admin/partners", undefined, 403);
    await call(staffClient, "GET", "/api/admin/partners?lookup=1");
    await expect(staffForm).not.toBeVisible();
    await ui
      .getByRole("row")
      .filter({ hasText: staff.username })
      .getByRole("button", { name: "Phân quyền" })
      .click();
    const staffEdit = ui.getByRole("dialog");
    await staffEdit.getByLabel("Khách sạn và loại phòng").uncheck();
    await staffEdit.getByLabel("Bài viết và chuyên mục").uncheck();
    await staffEdit.getByLabel("Đặt chỗ và xuất danh sách đơn").check();
    await staffEdit
      .getByRole("button", { name: "Lưu thay đổi", exact: true })
      .click();
    await expect(staffEdit).not.toBeVisible();
    await call(staffClient, "GET", "/api/admin/session", undefined, 401);
    await call(staffClient, "POST", "/api/admin/session", {
      username: staff.username,
      password: staffPassword,
    });
    await call(staffClient, "GET", "/api/admin/bookings");
    await call(staffClient, "GET", "/api/admin/products?bookable=1");
    await call(staffClient, "GET", "/api/admin/rooms", undefined, 403);
    await call(
      staffClient,
      "GET",
      "/api/admin/products?type=hotel",
      undefined,
      403,
    );
  } finally {
    await staffClient.dispose();
    await staffBrowser.close();
  }
  console.log(
    "PASS per-employee assignments, module navigation, scoped hotel catalog and permission changes",
  );
  const errors = [];
  const failedStyles = [];
  ui.on("pageerror", (e) => errors.push(e.message));
  ui.on("response", (response) => {
    if (
      ["stylesheet", "font"].includes(response.request().resourceType()) &&
      response.status() >= 400
    )
      failedStyles.push(response.url());
  });
  await ui.goto(baseURL + "/admin");
  await ui.getByRole("heading", { name: "Tổng quan", exact: true }).waitFor();
  const nav = ui.getByRole("navigation", { name: "Điều hướng quản trị" });
  // Sidebar links stay in the App Router and retain the page on refresh.
  const documentRequests = [];
  ui.on("request", (req) => {
    if (req.isNavigationRequest() && req.frame() === ui.mainFrame()) {
      documentRequests.push(req.url());
    }
  });
  await nav.getByRole("link", { name: "Khách sạn", exact: true }).click();
  await ui.waitForURL("**/admin/khach-san");
  await expect(
    nav.getByRole("link", { name: "Khách sạn", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    ui.getByRole("link", { name: "Thêm khách sạn", exact: true }),
  ).toHaveAttribute("href", "/admin/khach-san/them-moi");
  await ui
    .getByRole("navigation", { name: "Mục liên quan" })
    .getByRole("link", { name: "Loại phòng" })
    .click();
  await ui.waitForURL("**/admin/khach-san/loai-phong");
  await expect(ui.getByRole("heading", { level: 1 })).toHaveText("Loại phòng");
  await ui.goBack();
  await expect(ui.getByRole("heading", { level: 1 })).toHaveText("Khách sạn");
  await ui.goForward();
  await expect(ui.getByRole("heading", { level: 1 })).toHaveText("Loại phòng");
  assert.deepEqual(documentRequests, []);
  await ui.reload();
  await expect(ui.getByRole("heading", { level: 1 })).toHaveText("Loại phòng");

  await nav.getByRole("link", { name: "Khách sạn", exact: true }).click();
  await ui.getByRole("link", { name: "Thêm khách sạn", exact: true }).click();
  await expect(ui).toHaveURL(/\/admin\/khach-san\/them-moi$/);
  await expect(ui.getByRole("heading", { level: 1 })).toHaveText(
    "Thêm khách sạn",
  );
  await expect(ui.getByRole("dialog")).toHaveCount(0);
  await ui.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await ui.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  const hotelName = "Khách sạn nháp " + tag;
  await ui.getByLabel("Tên khách sạn", { exact: true }).fill(hotelName);
  await ui.getByLabel("Giá từ / đêm (VND)", { exact: true }).fill("630000");
  await ui
    .getByLabel("Mô tả khách sạn", { exact: true })
    .fill("Mô tả khách sạn QA.");
  const [hotelDraftResponse] = await Promise.all([
    ui.waitForResponse(
      (response) =>
        response.url().endsWith("/api/admin/products") &&
        response.request().method() === "POST",
    ),
    ui.getByRole("button", { name: "Lưu bản nháp", exact: true }).click(),
  ]);
  assert.equal(hotelDraftResponse.status(), 201);
  const hotelDraft = (await hotelDraftResponse.json()).data;
  created.products.push(hotelDraft.id);
  assert.equal(hotelDraft.type, "hotel");
  assert.equal(hotelDraft.price, 630000);
  assert.equal(hotelDraft.description, "Mô tả khách sạn QA.");
  assert.equal(hotelDraft.active, false);
  assert.equal(
    (await anonymous.get("/api/products/" + hotelDraft.id)).status(),
    404,
  );
  await ui.getByRole("link", { name: "Quản lý loại phòng" }).click();
  await expect(ui).toHaveURL(/\/admin\/khach-san\/loai-phong$/);

  await ui.setViewportSize({ width: 1440, height: 1000 });
  await nav.getByRole("link", { name: "Khách sạn", exact: true }).click();
  await ui.getByRole("link", { name: "Thêm khách sạn", exact: true }).click();
  await ui
    .getByRole("button", { name: "Chọn khách sạn mẫu", exact: true })
    .click();
  await ui.getByRole("option", { name: published.title, exact: true }).click();
  await ui.getByRole("button", { name: "Áp dụng mẫu", exact: true }).click();
  await expect(
    ui.getByLabel("Giá từ / đêm (VND)", { exact: true }),
  ).toHaveValue("500000");
  await ui
    .getByLabel("Tên khách sạn", { exact: true })
    .fill("Khách sạn đăng mới " + tag);
  await ui.locator('input[name="supply_verified"]').check();
  await ui.locator('input[name="price_verified"]').check();
  const [hotelPublishResponse] = await Promise.all([
    ui.waitForResponse(
      (response) =>
        response.url().endsWith("/api/admin/products") &&
        response.request().method() === "POST",
    ),
    ui.getByRole("button", { name: "Đăng khách sạn", exact: true }).click(),
  ]);
  assert.equal(hotelPublishResponse.status(), 201);
  const publishedHotel = (await hotelPublishResponse.json()).data;
  created.products.push(publishedHotel.id);
  assert.equal(publishedHotel.type, "hotel");
  assert.equal(publishedHotel.active, true);
  assert.equal(publishedHotel.price, 500000);
  const publicHotel = await call(
    anonymous,
    "GET",
    "/api/products/" + publishedHotel.id,
  );
  assert.deepEqual(publicHotel.rooms, []);
  await expect(
    ui.getByRole("heading", { name: "Đã đăng khách sạn" }),
  ).toBeVisible();
  console.log(
    "PASS dedicated hotel creation: access, drafts, hotel templates, publication and room management link",
  );

  await ui.goto(baseURL + "/admin/combo");
  await ui.getByRole("link", { name: "Thêm combo", exact: true }).click();
  const draft = ui.locator("main form");
  await expect(ui).toHaveURL(/\/admin\/combo\/them-moi$/);
  await draft
    .getByLabel("Tên combo", { exact: true })
    .fill("Combo nháp " + tag);
  const [createCombo] = await Promise.all([
    ui.waitForResponse(
      (response) =>
        response.url().endsWith("/api/admin/products") &&
        response.request().method() === "POST",
    ),
    draft.getByRole("button", { name: "Lưu bản nháp", exact: true }).click(),
  ]);
  assert.equal(createCombo.status(), 201);
  const newCombo = (await createCombo.json()).data;
  (created.products ??= []).push(newCombo.id);
  assert.equal(newCombo.type, "combo");
  assert.equal(newCombo.active, false);
  await expect(ui.getByRole("status")).toContainText("Đã lưu bản nháp");
  await expect(ui.getByRole("dialog")).toHaveCount(0);
  await ui.goto(baseURL + "/admin/tour");
  const statusFilter = ui.getByRole("button", {
    name: "Lọc danh sách",
    exact: true,
  });
  await statusFilter.click();
  const statusMenu = ui.getByRole("listbox", {
    name: "Lọc danh sách",
    exact: true,
  });
  await expect(statusMenu).toBeVisible();
  const [filterBounds, menuBounds] = await Promise.all([
    statusFilter.boundingBox(),
    statusMenu.boundingBox(),
  ]);
  assert.ok(Math.abs(menuBounds.x - filterBounds.x) < 8);
  assert.ok(Math.abs(menuBounds.width - filterBounds.width) < 16);
  await ui.keyboard.press("Escape");
  await ui.getByRole("link", { name: "Thêm tour", exact: true }).click();
  await expect(ui).toHaveURL(/\/admin\/tour\/them-moi$/);
  await expect(ui.getByRole("heading", { level: 1 })).toHaveText("Thêm tour");
  await expect(ui.getByRole("dialog")).toHaveCount(0);
  await ui.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await ui.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  const draftTourName = "Tour nháp " + tag;
  await ui.getByLabel("Tên tour", { exact: true }).fill(draftTourName);
  await ui.getByLabel("Giá bán / khách (VND)", { exact: true }).fill("520000");
  await ui
    .getByLabel("Giá gốc (VND, bỏ trống để ẩn)", { exact: true })
    .fill("500000");
  await ui.getByRole("button", { name: "Lưu bản nháp", exact: true }).click();
  await expect(ui.locator("#ad-record-form").getByRole("alert")).toHaveText(
    "Giá gốc phải lớn hơn hoặc bằng giá bán",
  );
  await ui
    .getByLabel("Giá gốc (VND, bỏ trống để ẩn)", { exact: true })
    .fill("");
  await ui
    .getByLabel("Mô tả tour", { exact: true })
    .fill("Mô tả tour lưu trực tiếp từ trang tạo.");
  const [savedDraftTour] = await Promise.all([
    ui.waitForResponse(
      (response) =>
        response.url().endsWith("/api/admin/products") &&
        response.request().method() === "POST",
    ),
    ui.getByRole("button", { name: "Lưu bản nháp", exact: true }).click(),
  ]);
  assert.equal(savedDraftTour.status(), 201);
  const draftTour = (await savedDraftTour.json()).data;
  created.products.push(draftTour.id);
  assert.equal(draftTour.active, false);
  assert.equal(draftTour.price, 520000);
  assert.equal(draftTour.description, "Mô tả tour lưu trực tiếp từ trang tạo.");
  assert.equal(
    (await anonymous.get("/api/products/" + draftTour.id)).status(),
    404,
  );
  await expect(
    ui.getByRole("link", { name: "Thêm lịch khởi hành" }),
  ).toHaveAttribute(
    "href",
    "/admin/tour/lich-khoi-hanh/them-moi?tour=" + draftTour.id,
  );
  await ui.setViewportSize({ width: 1440, height: 1000 });
  await ui.getByRole("link", { name: "Danh sách tour", exact: true }).click();
  await ui.getByRole("link", { name: "Thêm tour", exact: true }).click();
  await ui.getByRole("button", { name: "Chọn tour mẫu", exact: true }).click();
  await ui.getByRole("option", { name: tour.title, exact: true }).click();
  await ui.getByRole("button", { name: "Áp dụng mẫu", exact: true }).click();
  await expect(
    ui.getByLabel("Giá bán / khách (VND)", { exact: true }),
  ).toHaveValue("250000");
  await ui.getByLabel("Tên tour", { exact: true }).fill("Tour đăng mới " + tag);
  await ui.locator('input[name="supply_verified"]').check();
  await ui.locator('input[name="price_verified"]').check();
  const [publishedTourResponse] = await Promise.all([
    ui.waitForResponse(
      (response) =>
        response.url().endsWith("/api/admin/products") &&
        response.request().method() === "POST",
    ),
    ui.getByRole("button", { name: "Đăng tour", exact: true }).click(),
  ]);
  assert.equal(publishedTourResponse.status(), 201);
  const publishedTour = (await publishedTourResponse.json()).data;
  created.products.push(publishedTour.id);
  assert.equal(publishedTour.active, true);
  assert.equal(publishedTour.price, 250000);
  await expect(ui.getByRole("heading", { name: "Đã đăng tour" })).toBeVisible();
  assert.equal(
    (await anonymous.get("/api/products/" + publishedTour.id)).status(),
    200,
  );
  assert.equal(
    (await call(admin, "GET", "/api/admin/departures?tour=" + publishedTour.id))
      .data.length,
    0,
  );
  await ui.getByRole("link", { name: "Danh sách tour", exact: true }).click();
  console.log(
    "PASS dedicated tour creation: access, draft validation, templates and publication",
  );

  await ui.getByLabel("Tìm dữ liệu", { exact: true }).fill(tour.title);
  await ui.getByRole("link", { name: "Quản lý lịch " + tour.title }).click();
  await expect(ui).toHaveURL(
    new RegExp(`/admin/tour/lich-khoi-hanh\\?tour=${tour.id}$`),
  );
  await expect(ui.getByRole("heading", { level: 1 })).toHaveText(
    "Lịch khởi hành tour",
  );
  await ui.setViewportSize({ width: 320, height: 844 });
  await ui.getByRole("button", { name: "Khoảng lịch", exact: true }).click();
  await expect(
    ui.getByRole("option", { name: "Sắp tới", exact: true }),
  ).toBeVisible();
  await ui.keyboard.press("Escape");
  await ui.setViewportSize({ width: 1440, height: 1000 });
  await ui.getByRole("link", { name: "Thêm lịch", exact: true }).click();
  const departureEditor = ui.locator("main form");
  await expect(ui.getByRole("dialog")).toHaveCount(0);
  await expect(
    departureEditor.getByRole("button", { name: "Tour", exact: true }),
  ).toContainText(tour.title);
  await departureEditor
    .getByLabel("Ngày khởi hành", { exact: true })
    .fill("2099-12-10");
  await departureEditor.getByLabel("Sức chứa (chỗ)", { exact: true }).fill("8");
  await departureEditor
    .getByLabel("Giá riêng / khách (VND)", { exact: true })
    .fill("450000");
  await departureEditor.locator('input[name="supply_verified"]').check();
  await departureEditor
    .getByRole("button", { name: "Lưu lịch khởi hành", exact: true })
    .click();
  await expect(ui.getByRole("status")).toContainText(
    "Đã thêm 1 ngày khởi hành",
  );
  await ui.getByRole("link", { name: "Quay lại danh sách" }).click();
  const newDeparture = ui.getByRole("row").filter({ hasText: "10/12/2099" });
  await expect(newDeparture).toContainText("450.000");
  await expect(newDeparture).toContainText("Còn 8 chỗ");
  await newDeparture.getByRole("button", { name: /Sửa lịch/ }).click();
  const editDeparture = ui.getByRole("dialog", {
    name: "Chỉnh sửa lịch khởi hành",
  });
  await editDeparture.getByLabel("Mở bán lịch này", { exact: true }).uncheck();
  await editDeparture
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  await expect(newDeparture).toContainText("Đóng bán");
  await newDeparture.getByRole("button", { name: /Sửa lịch/ }).click();
  await editDeparture.getByLabel("Mở bán lịch này", { exact: true }).check();
  await editDeparture
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  await expect(newDeparture).toContainText("Đang mở bán");
  await create("departures", {
    product_id: tour.id,
    date: "2099-12-11",
    supply_verified: true,
    active: true,
  });
  await ui.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await ui.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await ui.setViewportSize({ width: 1440, height: 1000 });
  await ui.goto(
    baseURL +
      "/tour-hang-ngay?date=2099-12-10&q=" +
      encodeURIComponent(tour.title),
  );
  await ui
    .locator(`[data-service-id="${tour.id}"]`)
    .getByRole("button", { name: "Đặt tour", exact: true })
    .click();
  const tourDialog = ui.getByRole("dialog");
  await expect(tourDialog).toContainText("450.000");
  await tourDialog.getByLabel("Ngày khởi hành", { exact: true }).click();
  await tourDialog.getByRole("option", { name: /11 thg 12, 2099/ }).click();
  await expect(tourDialog).toContainText("250.000");

  for (const [path, label] of [
    ["bai-viet", "Blog & Tin tức"],
    ["bai-viet/chuyen-muc", "Chuyên mục bài viết"],
    ["khach-san/loai-phong", "Loại phòng"],
    ["xe-dua-don", "Bảng giá xe"],
    ["diem-den", "Điểm đến"],
    ["tour/lich-khoi-hanh", "Lịch khởi hành tour"],
    ["xe-dua-don/tuyen-xe", "Tuyến xe"],
    ["fast-track", "Fast-track"],
    ["khach-hang", "Khách hàng"],
    ["doi-tac", "Đối tác & Tài xế"],
    ["lien-he", "Liên hệ & Hỗ trợ"],
    ["trang-thong-tin", "Giới thiệu & Chính sách"],
    ["ban-dich", "Ngôn ngữ website"],
    ["phan-quyen", "Tài khoản & Phân quyền"],
  ]) {
    await ui.goto(baseURL + "/admin/" + path);
    await expect(ui.getByRole("heading", { level: 1 })).toHaveText(label);
    if (path !== "lien-he") {
      await ui.locator(`main a[href="/admin/${path}/them-moi"]`).click();
      await expect(ui).toHaveURL(baseURL + "/admin/" + path + "/them-moi");
      await expect(ui.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(ui.getByRole("dialog")).toHaveCount(0);
      await expect(
        ui.getByRole("link", { name: "Quay lại danh sách" }),
      ).toHaveAttribute("href", "/admin/" + path);
    }
  }
  await expect(
    nav.getByRole("link", { name: "Fast-track", exact: true }),
  ).toBeVisible();
  await expect(
    nav.getByRole("link", { name: "E-Visa", exact: true }),
  ).toHaveCount(0);
  const retiredAdminPage = await ui.request.get(baseURL + "/admin/e-visa", {
    maxRedirects: 0,
  });
  assert.equal(retiredAdminPage.status(), 307);
  assert.equal(retiredAdminPage.headers().location, "/admin/fast-track");
  const records = await call(admin, "GET", "/api/admin/requests");
  assert.ok(records.data.some((row) => row.id === fastTrack.id));
  assert.ok(records.data.every((row) => row.kind === "fast-track"));
  await ui.goto(baseURL + "/admin/fast-track");
  const requestRow = ui.getByRole("row").filter({ hasText: tag });
  await expect(requestRow).toHaveCount(1);
  await expect(requestRow).toContainText("Đã xác nhận");
  await expect(requestRow).toContainText("01/12/2099");
  await requestRow.getByRole("button", { name: "Xử lý" }).click();
  await expect(ui.getByRole("dialog")).toBeVisible();
  await expect(
    ui.getByRole("dialog").getByLabel("Dịch vụ", { exact: true }),
  ).toHaveCount(0);
  await ui.keyboard.press("Escape");
  await ui.goto(baseURL + "/admin/ban-dich");
  const createTranslation = ui.getByRole("link", {
    name: "Thêm mới",
    exact: true,
  });
  await createTranslation.click();
  const translationForm = ui.locator("main form");
  await translationForm.getByLabel("Cần dịch", { exact: true }).click();
  await translationForm
    .getByRole("option", { name: "Dịch vụ", exact: true })
    .click();
  await translationForm.getByLabel("Mục cần dịch").click();
  await translationForm
    .getByRole("option", { name: product.title, exact: true })
    .click();
  await translationForm.getByLabel("Ngôn ngữ", { exact: true }).click();
  await translationForm
    .getByRole("option", { name: "Русский", exact: true })
    .click();
  const translatedTitle = "Bản dịch thử " + tag;
  await translationForm
    .getByLabel("Tên dịch vụ", { exact: true })
    .fill(translatedTitle);
  const [savedTranslation] = await Promise.all([
    ui.waitForResponse(
      (response) =>
        response.url().endsWith("/api/admin/translations") &&
        response.request().method() === "POST",
    ),
    translationForm
      .getByRole("button", { name: "Lưu thay đổi", exact: true })
      .click(),
  ]);
  assert.equal(savedTranslation.status(), 201);
  const savedTranslationData = (await savedTranslation.json()).data;
  (created.translations ??= []).push(savedTranslationData.id);
  assert.equal(savedTranslationData.value.title, translatedTitle);
  await expect(translationForm).toHaveCount(0);
  const locale = await request.newContext({ baseURL });
  try {
    await call(locale, "POST", "/api/locale", { locale: "ru" });
    const russianListing = await (
      await locale.get("/khach-san?destination=" + destination.id)
    ).text();
    assert.ok(russianListing.includes(published.title));
    assert.ok(russianListing.includes(translatedTitle));
  } finally {
    await locale.dispose();
  }

  await ui.setViewportSize({ width: 390, height: 844 });
  await ui.getByRole("button", { name: "Mở menu quản trị" }).click();
  await expect(ui.getByRole("dialog", { name: "Menu quản trị" })).toBeVisible();
  await ui.keyboard.press("Escape");
  await expect(
    ui.getByRole("button", { name: "Mở menu quản trị" }),
  ).toBeFocused();
  await ui.getByRole("button", { name: "Mở menu quản trị" }).click();
  await nav.getByRole("link", { name: "Bảng giá xe", exact: true }).click();
  await expect(ui.getByRole("heading", { level: 1 })).toHaveText("Bảng giá xe");
  await expect(
    ui.getByRole("button", { name: "Mở menu quản trị" }),
  ).toHaveAttribute("aria-expanded", "false");
  assert.equal(
    await ui.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await ui.setViewportSize({ width: 1440, height: 1000 });

  await nav.getByRole("link", { name: "Quản lý đơn đặt", exact: true }).click();
  await expect(nav.locator('a[href^="/admin/dat-cho/"]')).toHaveCount(0);
  await expect(ui.getByLabel("Loại dịch vụ", { exact: true })).toBeVisible();
  await ui.getByRole("link", { name: "Tạo đơn thủ công", exact: true }).click();
  const manual = ui.getByRole("main");
  await manual.getByLabel("Dịch vụ", { exact: true }).click();
  await manual.getByRole("option", { name: tour.title }).click();
  await manual.getByLabel("Họ và tên").fill(`Thủ công ${tag}`);
  await manual.getByLabel("Số điện thoại").fill(phone);
  await manual.getByLabel("Ngày sử dụng", { exact: true }).click();
  await manual.getByRole("option", { name: /10 thg 12, 2099/ }).click();
  await expect(manual).toContainText("450.000");
  await manual
    .getByRole("button", { name: "Tạo đơn đặt chỗ", exact: true })
    .click();
  await expect(manual.getByRole("status")).toContainText("Đã tạo đơn");
  await ui.getByRole("link", { name: "Quay lại danh sách" }).click();
  await ui.getByLabel("Tìm dữ liệu").fill(`Thủ công ${tag}`);
  await ui.getByRole("button", { name: "Lọc đơn", exact: true }).click();
  await ui
    .getByRole("button", { name: `Thủ công ${tag}`, exact: true })
    .click();
  await expect(ui.getByRole("dialog")).toContainText(
    "Nhân viên tạo đơn thủ công",
  );
  await ui.keyboard.press("Escape");
  await expect(ui.getByRole("link", { name: "Xuất Excel" })).toHaveAttribute(
    "href",
    /format=xlsx/,
  );
  console.log(
    "PASS admin manual booking, dated filters, XLSX and uploaded WebP",
  );
  await nav.getByRole("link", { name: "Blog & Tin tức", exact: true }).click();
  await expect(
    ui.getByRole("columnheader", { name: "Cập nhật", exact: true }),
  ).toBeVisible();
  await expect(
    ui
      .getByRole("row")
      .filter({ has: ui.getByRole("cell", { name: tag, exact: true }) })
      .getByRole("cell", { name: "Đã đăng", exact: true }),
  ).toBeVisible();
  await ui.getByRole("link", { name: "Viết bài mới", exact: true }).click();
  await expect(ui).toHaveURL(/\/admin\/bai-viet\/them-moi$/);
  await ui.reload();
  await expect(ui.getByRole("dialog")).toHaveCount(0);
  const writerTitle = "Đi biển " + tag;
  const writerSlug = "di-bien-" + tag;
  await ui.getByLabel("Tiêu đề", { exact: true }).fill(writerTitle);
  await expect(ui.getByLabel("Đường dẫn", { exact: true })).toHaveValue(
    writerSlug,
  );
  const bodyEditor = ui.getByRole("textbox", { name: "Nội dung bài viết" });
  await bodyEditor.fill("Lịch trình");
  await ui.getByLabel("Kiểu đoạn văn").click();
  await ui.getByRole("option", { name: "Tiêu đề 2", exact: true }).click();
  await bodyEditor.press("End");
  await bodyEditor.press("Enter");
  await ui.getByRole("button", { name: "In đậm", exact: true }).click();
  await ui.keyboard.insertText("Buổi sáng");
  await expect(bodyEditor.locator("strong")).toHaveText("Buổi sáng");
  await ui.getByRole("button", { name: "Chèn liên kết", exact: true }).click();
  await ui.getByLabel("Văn bản liên kết").fill("Xem tour");
  await ui.getByLabel("Địa chỉ liên kết").fill("/tour-hang-ngay");
  await ui.getByRole("button", { name: "Chèn vào bài" }).click();
  await ui.setViewportSize({ width: 390, height: 844 });
  await expect(
    ui.getByRole("button", { name: "Xem trước", exact: true }),
  ).toBeVisible();
  assert.ok(
    await ui.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await ui.getByRole("button", { name: "Xem trước", exact: true }).click();
  await expect(ui.locator(".ad-writing-preview h2")).toHaveText("Lịch trình");
  await expect(ui.locator(".ad-writing-preview strong")).toHaveText(
    "Buổi sáng",
  );
  await ui.setViewportSize({ width: 1440, height: 900 });
  const savedDraft = ui.waitForResponse(
    (r) =>
      r.url().endsWith("/api/admin/articles") &&
      r.request().method() === "POST",
  );
  await ui.getByRole("button", { name: "Lưu bản nháp", exact: true }).click();
  const savedArticle = (await (await savedDraft).json()).data;
  created.articles.push(savedArticle.id);
  assert.equal(savedArticle.status, "draft");
  assert.equal((await anonymous.get("/blog/" + writerSlug)).status(), 404);
  const writerRow = ui
    .getByRole("row")
    .filter({ has: ui.getByRole("cell", { name: writerTitle, exact: true }) });
  await writerRow.getByRole("button", { name: "Sửa", exact: true }).click();
  await expect(bodyEditor.locator("strong")).toHaveText("Buổi sáng");
  await ui
    .getByRole("dialog")
    .getByLabel("Trạng thái", { exact: true })
    .click();
  await ui.getByRole("option", { name: "Đã đăng", exact: true }).click();
  await ui
    .getByRole("dialog")
    .getByRole("button", { name: "Lưu thay đổi" })
    .click();
  await expect(writerRow).toContainText("Đã đăng");
  const articleTab = await ui.context().newPage();
  await articleTab.goto(baseURL + "/blog/" + writerSlug);
  await expect(articleTab.locator("article h2")).toHaveText("Lịch trình");
  await expect(articleTab.locator("article strong")).toHaveText("Buổi sáng");
  await expect(
    articleTab.getByRole("link", { name: "Xem tour", exact: true }),
  ).toHaveAttribute("href", "/tour-hang-ngay");
  await articleTab.close();
  await fs.mkdir("test-results/modules", { recursive: true });
  await ui.screenshot({ path: "test-results/modules/admin-blog.png" });
  assert.equal(
    await ui
      .locator(".ad-content")
      .evaluate((element) => getComputedStyle(element).maxWidth),
    "none",
    "Admin content width is capped",
  );
  for (const width of [1440, 390, 320]) {
    await ui.setViewportSize({ width, height: 900 });
    for (const [path, selector] of [
      ["/xe-dua-don", "#pickup-select.transfer-field"],
      ["/xe-dua-don", "#dropoff-select.transfer-field"],
      ["/", '[data-home-search] button[aria-haspopup="listbox"]'],
      ["/khach-san", "button.hotel-search-field"],
      ["/tour-hang-ngay", ".tour-search-form button[aria-haspopup='listbox']"],
    ]) {
      await ui.goto(baseURL + path);
      const trigger = ui.locator(selector).first();
      await trigger.click();
      const menu = ui.locator("[data-select-menu]");
      await expect(menu).toBeVisible();
      const [buttonRect, menuRect] = await Promise.all([
        trigger.boundingBox(),
        menu.boundingBox(),
      ]);
      assert.ok(
        Math.abs(menuRect.x - buttonRect.x) <= 1,
        `${path} menu is offset at ${width}px`,
      );
      assert.ok(
        Math.abs(menuRect.width - buttonRect.width) <= 1,
        `${path} menu width differs at ${width}px`,
      );
      assert.ok(menuRect.x >= 0 && menuRect.x + menuRect.width <= width + 1);
      await ui.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
    }
  }
  for (const width of [1920, 1440, 768, 390, 320]) {
    await ui.setViewportSize({ width, height: 900 });
    for (const path of [
      "/khach-san?q=Bãi%20Dài",
      "/blog",
      "/fast-track",
      "/lien-he",
      "/tra-cuu",
      "/blog/" + article.slug,
      "/thong-tin/" + page.slug,
    ]) {
      assert.equal((await ui.goto(baseURL + path)).status(), 200);
      await ui.locator("h1").waitFor();
      await expect(ui.locator(".public-page-hero p")).toHaveCount(0);
      await ui.evaluate(() => document.fonts.ready);
      assert.equal(
        await ui.evaluate(() =>
          document.fonts.check('16px "Plus Jakarta Sans"'),
        ),
        true,
      );
      const styling = await ui.locator("main").evaluate((main) => {
        const heading = main.querySelector("h1");
        const controls = [
          ...main.querySelectorAll(
            "input:not([type=radio]),select,button[type=submit]",
          ),
        ];
        return {
          headingSize: parseFloat(getComputedStyle(heading).fontSize),
          controlsUsable: controls.every(
            (control) => control.getBoundingClientRect().height >= 44,
          ),
          controlsStyled: controls.every(
            (control) =>
              parseFloat(getComputedStyle(control).borderRadius) >= 8,
          ),
          adminClasses: main.querySelectorAll(
            '[class*="ad-input"],[class*="ad-badge"]',
          ).length,
        };
      });
      assert.ok(styling.headingSize >= 28, `${path} heading CSS missing`);
      assert.ok(
        styling.controlsUsable && styling.controlsStyled,
        `${path} control CSS missing at ${width}`,
      );
      assert.equal(styling.adminClasses, 0, `${path} depends on admin CSS`);
      for (const container of await ui.locator(".public-container").all()) {
        assert.equal(
          await container.evaluate((element) =>
            Math.round(element.getBoundingClientRect().width),
          ),
          width,
          `${path} container width is capped at ${width}`,
        );
      }
      await expect(
        ui.locator(".floating-contacts [data-contact-channel]"),
      ).toHaveCount(6);
      assert.equal(
        await ui.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        `${path} overflow at ${width}`,
      );
      if (width === 1440 || width === 390) {
        await ui.screenshot({
          path: `test-results/modules/${path.slice(1).replace(/[^a-zA-Z0-9_-]+/g, "-")}-${width}.png`,
          animations: "disabled",
        });
      }
    }
  }
  await ui.goto(baseURL + "/blog?q=legacy-filter&category=legacy-category");
  await expect(
    ui.getByRole("heading", { name: "Bài viết mới nhất" }),
  ).toBeVisible();
  await expect(ui.locator("main form")).toHaveCount(0);
  await ui
    .getByRole("link", { name: "Đọc tiếp: " + article.title, exact: true })
    .click();
  await expect(ui.locator("h1")).toHaveText(article.title);
  await ui
    .getByRole("navigation", { name: "Đường dẫn" })
    .getByRole("link", { name: "Blog" })
    .click();
  await expect(ui).toHaveURL(/\/blog$/);
  await ui.goto(baseURL + "/fast-track");
  await ui.screenshot({ path: "test-results/modules/fast-track-mobile.png" });
  await ui
    .getByRole("link", { name: "Nhận báo giá", exact: true })
    .click();
  await expect(ui).toHaveURL(/#yeu-cau-fast-track$/);
  const fastTrackForm = ui.locator("#yeu-cau-fast-track form");
  await fastTrackForm.getByLabel("Họ và tên").fill(tag + " fast-track");
  await fastTrackForm.getByLabel("Điện thoại").fill(phone);
  await fastTrackForm.getByLabel("Email").fill("fast-track-qa@example.test");
  await fastTrackForm
    .getByLabel("Ngày giờ đến (giờ Việt Nam)")
    .fill("2099-12-01T10:00");
  await fastTrackForm.getByLabel("Sân bay đến").fill("Cam Ranh");
  await fastTrackForm.getByLabel("Quốc tịch").fill("Hàn Quốc");
  const [fastTrackResponse] = await Promise.all([
    ui.waitForResponse(
      (response) =>
        response.url().endsWith("/api/requests") &&
        response.request().method() === "POST",
    ),
    fastTrackForm
      .getByRole("button", { name: "Gửi yêu cầu", exact: true })
      .click(),
  ]);
  assert.equal(fastTrackResponse.status(), 201);
  const fastTrackRequest = await fastTrackResponse.json();
  created.requests.push(fastTrackRequest.id);
  await expect(fastTrackForm.getByRole("status")).toContainText(
    fastTrackRequest.id,
  );
  const storedFastTrack = (
    await db.query("SELECT kind,airport FROM service_requests WHERE id=$1", [
      fastTrackRequest.id,
    ])
  ).rows[0];
  assert.deepEqual(storedFastTrack, {
    kind: "fast-track",
    airport: "Cam Ranh",
  });
  await ui.goto(baseURL + "/tra-cuu");
  await ui.getByLabel("Mã booking", { exact: true }).fill(booking.id);
  await ui.getByLabel("Số điện thoại đã đặt", { exact: true }).fill(phone);
  await ui
    .getByRole("button", { name: "Tra cứu booking", exact: true })
    .click();
  await expect(ui.getByRole("status")).toContainText("Hoàn tất");
  const badge = ui.locator('.public-booking-status[data-status="completed"]');
  await expect(badge).toBeVisible();
  assert.equal(
    await badge.evaluate((element) => getComputedStyle(element).display),
    "inline-flex",
  );
  await ui.screenshot({
    path: "test-results/modules/lookup-result-mobile.png",
    animations: "disabled",
  });
  assert.deepEqual(failedStyles, []);
  assert.deepEqual(errors, []);
  console.log(
    "PASS module UI: admin menus/editor, 35 responsive public route cases, uncapped page widths, CSS/fonts, styled controls and public booking status",
  );
} finally {
  if (browser) await browser.close();
  if (created.products?.length) {
    await db.query(
      "DELETE FROM booking_history WHERE booking_id IN(SELECT id FROM bookings WHERE product_id=ANY($1::text[]))",
      [created.products],
    );
    await db.query("DELETE FROM bookings WHERE product_id=ANY($1::text[])", [
      created.products,
    ]);
    await db.query("DELETE FROM rooms WHERE product_id=ANY($1::text[])", [
      created.products,
    ]);
    await db.query("DELETE FROM departures WHERE product_id=ANY($1::text[])", [
      created.products,
    ]);
    await db.query("DELETE FROM products WHERE id=ANY($1::text[])", [
      created.products,
    ]);
  }
  if (created.routes?.length) {
    const routes = (
      await db.query(
        "SELECT code FROM transfer_routes WHERE id=ANY($1::uuid[])",
        [created.routes],
      )
    ).rows;
    for (const r of routes) {
      await db.query("DELETE FROM products WHERE id LIKE $1", [
        "transfer-" + r.code + "-%",
      ]);
      await db.query("DELETE FROM transfer_fares WHERE route=$1", [r.code]);
    }
  }
  for (const [resource, table] of [
    ["translations", "translations"],
    ["articles", "articles"],
    ["categories", "article_categories"],
    ["pages", "information_pages"],
    ["requests", "service_requests"],
    ["contacts", "contacts"],
    ["partners", "partners"],
    ["routes", "transfer_routes"],
    ["destinations", "destinations"],
    ["users", "admin_users"],
  ])
    if (created[resource]?.length)
      await db.query(`DELETE FROM ${table} WHERE id=ANY($1::uuid[])`, [
        created[resource],
      ]);
  if (created.image)
    await db.query("DELETE FROM site_images WHERE id=$1", [created.image]);
  await db.query("DELETE FROM customers WHERE phone=$1", [phone]);
  await db.end();
  await admin.dispose();
  await anonymous.dispose();
}
