import fs from "node:fs";
import pg from "pg";
import { migrate } from "./lib/migrations.mjs";
import { connectionOptions } from "../db/connection.mjs";
const db = new pg.Pool(
  connectionOptions(process.env.DIRECT_URL || process.env.DATABASE_URL),
);
try {
  if (process.argv[2] === "migrate") {
    await migrate(db);
    console.log("Migration complete");
  } else if (process.argv[2] === "hotel-descriptions") {
    const hotels = JSON.parse(fs.readFileSync("db/seed/products.json", "utf8"))
      .filter((p) => p.type === "hotel" && p.description.trim())
      .map(({ id, title, description }) => ({ id, title, description }));
    const { rowCount } = await db.query(
      `UPDATE products p SET description=h.description, updated_at=now()
       FROM jsonb_to_recordset($1::jsonb) h(id text, title text, description text)
       WHERE p.type='hotel' AND p.id=h.id AND p.title=h.title
         AND btrim(coalesce(p.description,''))=''`,
      [JSON.stringify(hotels)],
    );
    console.log(`Filled ${rowCount} missing hotel descriptions.`);
  } else if (process.argv[2] === "seed") {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const products = JSON.parse(
        fs.readFileSync("db/seed/products.json", "utf8"),
      );
      const fares = JSON.parse(fs.readFileSync("db/seed/fares.json", "utf8"));
      for (const [index, p] of products.entries())
        await client.query(
          "INSERT INTO products(id,type,title,price,image,location,rating,description,position) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(id) DO NOTHING",
          [
            p.id,
            p.type,
            p.title,
            p.price,
            p.image,
            p.location,
            p.rating,
            p.description,
            index,
          ],
        );
      for (const [route, prices] of Object.entries(fares))
        for (const [i, vehicle] of [
          "4cho",
          "7cho",
          "16cho",
        ].entries()) {
          await client.query(
            "INSERT INTO transfer_fares(route,vehicle,price) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
            [route, vehicle, prices[i]],
          );
          await client.query(
            "INSERT INTO products(id,type,title,price,location,description) VALUES($1,'transfer',$2,$3,$4,$5) ON CONFLICT DO NOTHING",
            [
              `transfer-${route}-${vehicle}`,
              `Xe ${vehicle} · ${route}`,
              prices[i],
              route,
              "Giá mỗi chuyến, chưa bao gồm yêu cầu phát sinh.",
            ],
          );
        }
      await client.query(
        `INSERT INTO transfer_routes(id,code,pickup_id,dropoff_id,title,category)
         SELECT gen_random_uuid(),f.code,pickup.id,dropoff.id,pickup.name||' → '||dropoff.name,
           CASE WHEN 'CXR' IN (pickup.code,dropoff.code) THEN 'airport'
             WHEN pickup.code IN ('DALAT','TUY_HOA') OR dropoff.code IN ('DALAT','TUY_HOA') THEN 'intercity'
             ELSE 'local' END
         FROM unnest($1::text[]) AS f(code)
         JOIN destinations pickup ON starts_with(f.code,pickup.code||'_')
         JOIN destinations dropoff ON dropoff.code=substring(f.code FROM length(pickup.code)+2)
         WHERE pickup.id<>dropoff.id
         ORDER BY pickup.id,dropoff.id
         ON CONFLICT(code) DO NOTHING`,
        [Object.keys(fares)],
      );
      await client.query("COMMIT");
      console.log(`Seeded ${products.length} cards and 24 transfer fares`);
      await import("./seed-content.mjs");
      await import("./seed-translations.mjs");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } else throw new Error("Use migrate or seed");
} finally {
  await db.end();
}
