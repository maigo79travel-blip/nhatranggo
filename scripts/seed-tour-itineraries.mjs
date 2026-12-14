import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { connectionOptions } from "../db/connection.mjs";

const plans = JSON.parse(
  readFileSync(
    new URL("../db/seed/tour-itineraries.json", import.meta.url),
    "utf8",
  ),
);
const labels = {
  "tour-summary": "Giới thiệu tour",
  "tour-duration": "Thời lượng",
  "tour-meeting-point": "Điểm đón / tập trung",
  "tour-itinerary": "Lịch trình chi tiết",
  "tour-policy": "Lưu ý & chính sách",
};
const entries = new Map();
for (const plan of plans) {
  if (
    !Array.isArray(plan.ids) ||
    !plan.ids.length ||
    !Array.isArray(plan.itinerary) ||
    plan.itinerary.length < 3
  )
    throw Error("Invalid tour itinerary seed.");
  const values = [
    plan.summary,
    plan.duration,
    plan.meeting,
    plan.itinerary.join("\n\n"),
    plan.policy,
  ];
  if (
    values.some(
      (value) =>
        typeof value !== "string" || !value.trim() || value.length > 10000,
    )
  )
    throw Error("Invalid itinerary content.");
  for (const id of plan.ids) {
    if (entries.has(id)) throw Error("Duplicate tour ID in itinerary seed.");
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
    "SELECT id,title,content FROM products WHERE type='tour' AND id=ANY($1::text[]) ORDER BY id FOR UPDATE",
    [[...entries.keys()]],
  );
  const changes = rows.flatMap((row) => {
    const content = row.content || {};
    const additions = Object.fromEntries(
      Object.entries(entries.get(row.id)).filter(([key]) => {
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
      `Would update ${changes.length} tours. ${rows.length - changes.length} existing tours unchanged; ${entries.size - rows.length} seed IDs absent.`,
    );
  } else {
    if (changes.length) {
      const directory = new URL("../.local/backups/", import.meta.url);
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      const backup = new URL(`tour-itineraries-${Date.now()}.json`, directory);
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
      `Seeded proposed itineraries for ${changes.length} tours. Preserved ${rows.length - changes.length} existing tours; ${entries.size - rows.length} seed IDs absent.`,
    );
  }
} catch (error) {
  await db.query("ROLLBACK");
  throw error;
} finally {
  await db.end();
}
