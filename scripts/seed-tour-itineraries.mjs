import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { connectionOptions } from "../db/connection.mjs";

const combos = process.argv.includes("--combos");
const type = combos ? "combo" : "tour";
const plans = JSON.parse(
  readFileSync(
    new URL(`../db/seed/${type}-itineraries.json`, import.meta.url),
    "utf8",
  ),
);
const labels = {
  "tour-summary": "Giới thiệu " + type,
  "tour-duration": "Thời lượng",
  "tour-meeting-point": "Điểm đón / tập trung",
  "tour-itinerary": "Lịch trình chi tiết",
  "tour-policy": "Lưu ý & chính sách",
  ...(combos
    ? {
        "tour-included": "Giá bao gồm",
        "tour-excluded": "Giá không bao gồm",
        "tour-gallery": "Ảnh lịch trình",
      }
    : {}),
};
const entries = new Map();
for (const plan of plans) {
  if (
    !Array.isArray(plan.ids) ||
    !plan.ids.length ||
    !Array.isArray(plan.itinerary) ||
    plan.itinerary.length < 3
  )
    throw Error("Invalid itinerary seed.");
  if (
    combos &&
    (!Array.isArray(plan.gallery) ||
      plan.gallery.length < plan.itinerary.length ||
      !plan.gallery.every(
        (url) =>
          /^\/images\/[a-z0-9/-]+\.(webp|jpg)$/i.test(url) &&
          existsSync(new URL("../public" + url, import.meta.url)),
      ))
  ) {
    throw Error("Missing combo images for " + plan.ids.join(", "));
  }
  const values = [
    plan.summary,
    plan.duration,
    plan.meeting,
    plan.itinerary.join("\n\n"),
    plan.policy,
    ...(combos
      ? [
          plan.included.join("\n"),
          plan.excluded.join("\n"),
          plan.gallery.join("\n"),
        ]
      : []),
  ];
  if (
    values.some(
      (value) =>
        typeof value !== "string" || !value.trim() || value.length > 10000,
    )
  )
    throw Error("Invalid itinerary content.");
  for (const id of plan.ids) {
    if (entries.has(id)) throw Error("Duplicate product ID in itinerary seed.");
    entries.set(
      id,
      Object.fromEntries(
        Object.entries(labels).map(([key, label], i) => [
          key,
          { kind: "text", label, value: values[i] },
        ]),
      ),
    );
  }
}
const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!connectionString) throw Error("Set DATABASE_URL or DIRECT_URL.");
const db = new pg.Client(connectionOptions(connectionString));
await db.connect();
try {
  await db.query("BEGIN");
  const { rows } = await db.query(
    "SELECT id,title,content FROM products WHERE type=$2 AND id=ANY($1::text[]) ORDER BY id FOR UPDATE",
    [[...entries.keys()], type],
  );
  const changes = rows.flatMap((row) => {
    const content = row.content || {};
    // Each gallery row is paired with a specific itinerary stop.
    const customPlan =
      combos &&
      ["tour-itinerary", "tour-gallery"].some((key) => {
        const value = content[key]?.value;
        return (
          typeof value === "string" &&
          value.trim() &&
          value.trim() !== entries.get(row.id)[key].value
        );
      });
    const additions = Object.fromEntries(
      Object.entries(entries.get(row.id)).filter(([key]) => {
        if (customPlan && (key === "tour-itinerary" || key === "tour-gallery"))
          return false;
        const current = content[key];
        return (
          !current ||
          (typeof current.value === "string" && !current.value.trim())
        );
      }),
    );
    return Object.keys(additions).length ? [{ row, additions }] : [];
  });
  if (process.argv.includes("--dry-run")) {
    await db.query("ROLLBACK");
    console.log(
      `Would update ${changes.length} ${type}s. ${rows.length - changes.length} existing ${type}s unchanged; ${entries.size - rows.length} seed IDs absent.`,
    );
  } else {
    if (changes.length) {
      const directory = new URL("../.local/backups/", import.meta.url);
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      const backup = new URL(
        `${type}-itineraries-${Date.now()}.json`,
        directory,
      );
      writeFileSync(
        backup,
        JSON.stringify(
          changes.map(({ row }) => row),
          null,
          2,
        ) + "\n",
        { mode: 0o600 },
      );
      for (const { row, additions } of changes)
        await db.query(
          "UPDATE products SET content=COALESCE(content,'{}'::jsonb)||$2::jsonb,updated_at=now() WHERE id=$1",
          [row.id, JSON.stringify(additions)],
        );
      console.log(`Backup saved to ${fileURLToPath(backup)}.`);
    }
    await db.query("COMMIT");
    console.log(
      `Seeded proposed itineraries for ${changes.length} ${type}s. Preserved ${rows.length - changes.length} existing ${type}s; ${entries.size - rows.length} seed IDs absent.`,
    );
  }
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
