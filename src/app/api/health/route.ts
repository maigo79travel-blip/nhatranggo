import { db } from "@/lib/db";
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const expected: string[] = JSON.parse(process.env.APP_MIGRATIONS || "[]");
    const {
      rows: [schema],
    } = await db.query(
      "SELECT count(*)::int AS applied FROM schema_migrations WHERE name=ANY($1::text[])",
      [expected],
    );
    if (expected.length && schema.applied === expected.length)
      return Response.json({ status: "ok" }, { headers });
  } catch {
    // Avoid exposing credentials or schema details on this public endpoint.
  }
  return Response.json({ status: "unavailable" }, { status: 503, headers });
}
