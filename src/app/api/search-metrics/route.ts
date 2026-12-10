import { z } from "zod";
import { db } from "@/lib/db";
import { readJson, errorResponse } from "@/lib/http";
import { requireSameOrigin, rateLimit } from "@/lib/request-security";
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const { type } = z
      .object({ type: z.enum(["hotel", "tour", "combo", "transfer"]) })
      .parse(await readJson(request, 512));
    await rateLimit(request, "empty-search", 120, 60);
    await db.query(
      "INSERT INTO empty_search_counts(kind) VALUES($1) ON CONFLICT(day,kind) DO UPDATE SET searches=empty_search_counts.searches+1",
      [type],
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}
