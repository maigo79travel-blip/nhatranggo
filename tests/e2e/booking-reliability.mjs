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
const post = (path, body) =>
  fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", origin: base },
    body: JSON.stringify(body),
  });
const body = {
  name: "QA inventory",
  phone: "0904567999",
  guests: 2,
  date: "2099-09-01",
  returnDate: "2099-09-03",
  roomId: room,
  productId: id,
  submissionKey: randomUUID(),
};
try {
  await db.query(
    "UPDATE notification_settings SET enabled=false WHERE id='telegram'",
  );
  await db.query(
    "INSERT INTO products(id,type,title,location,price,active,supply_verified,price_verified) VALUES($1,'hotel',$1,'Nha Trang',100000,true,true,true)",
    [id],
  );
  await db.query(
    "INSERT INTO rooms(id,product_id,title,price,capacity,stock,active,supply_verified,price_verified) VALUES($1,$2,'QA',100000,2,1,true,true,true)",
    [room, id],
  );
  const send = (patch = {}) => post("/api/bookings", { ...body, ...patch });
  const pair = await Promise.all([send(), send()]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 201]);
  const [a, b] = await Promise.all(pair.map((r) => r.json()));
  assert.equal(a.id, b.id);
  assert.equal((await send({ guests: 1 })).status, 409);
  assert.equal((await send({ submissionKey: randomUUID() })).status, 409);
  const matches = await fetch(
    base +
      "/api/products?type=hotel&date=" +
      body.date +
      "&returnDate=" +
      body.returnDate +
      "&q=" +
      id,
  );
  assert.equal((await matches.json()).data.length, 0);
  const roomDetails = await (
    await fetch(
      base +
        "/api/products/" +
        id +
        "?date=" +
        body.date +
        "&returnDate=" +
        body.returnDate,
    )
  ).json();
  assert.equal(roomDetails.rooms[0].available, false);
  const checkStay = (checkout) =>
    fetch(
      base +
        "/api/products/availability?guests=2&date=" +
        body.date +
        "&returnDate=" +
        checkout,
    );
  assert.equal((await checkStay(body.date)).status, 400);
  assert(!(await (await checkStay(body.returnDate)).json()).includes(id));
  const next = () =>
    send({
      submissionKey: randomUUID(),
      date: body.returnDate,
      returnDate: "2099-09-05",
    });
  const races = await Promise.all([next(), next()]);
  assert.deepEqual(races.map((r) => r.status).sort(), [201, 409]);
  assert.equal(
    (await post("/api/bookings/lookup", { id: a.id, phone: body.phone }))
      .status,
    200,
  );
  assert.equal(
    (await post("/api/bookings/lookup", { id: a.id, phone: "0904567000" }))
      .status,
    404,
  );
  await db.query("UPDATE rooms SET stock=3 WHERE id=$1", [room]);
  const multi = () =>
    send({ guests: 4, roomCount: 2, submissionKey: randomUUID() });
  const attempts = await Promise.all([multi(), multi()]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
  const peak = await db.query("SELECT room_peak($1,$2,$3) AS used", [
    room,
    body.date,
    body.returnDate,
  ]);
  assert.equal(peak.rows[0].used, 3);
  assert.equal(
    (await send({ guests: 5, roomCount: 2, submissionKey: randomUUID() }))
      .status,
    400,
  );
  assert.equal((await fetch(base + "/api/cron/notifications")).status, 401);
  assert.equal((await fetch(base + "/api/health")).status, 200);
  assert(
    (await (await fetch(base + "/sitemap.xml")).text()).includes(
      "/khach-san/" + id,
    ),
  );
  await db.query("UPDATE products SET price_verified=false WHERE id=$1", [id]);
  const catalog = await (
    await fetch(base + "/api/products?type=hotel&q=" + id)
  ).json();
  assert.equal(catalog.data.find((item) => item.id === id).price, null);
  console.log(
    "PASS booking retries, inventory races, checkout boundaries, price, lookup, sitemap and health",
  );
} finally {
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
