import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Product, ContentEntry } from "@/lib/types";
import type { Locale } from "@/lib/locale";
import { publicProductFields, publicProductWhere } from "./product-visibility";
import { tourDetailFields } from "./tour-detail-fields";

export const getTourDetail = cache(async (id: string, locale: Locale) => {
  if (!id || id.length > 100) return;
  const {
    rows: [row],
  } = await db.query<Product & { tour_content: Record<string, ContentEntry> }>(
    `SELECT ${publicProductFields()},
      (SELECT COALESCE(jsonb_object_agg(entry.key, entry.value),'{}'::jsonb)
       FROM jsonb_each(COALESCE(p.content,'{}'::jsonb) || COALESCE(t.value->'content','{}'::jsonb)) AS entry
       WHERE entry.key=ANY($3::text[]) AND entry.value->>'kind'='text') AS tour_content
     FROM products p LEFT JOIN translations t ON t.entity='product' AND t.entity_key=p.id AND t.locale=$2
     WHERE p.id=$1 AND p.type='tour' AND ${publicProductWhere}`,
    [id, locale, tourDetailFields.map(({ key }) => key)],
  );
  if (!row) return;
  const { tour_content, ...product } = row;
  const text = (key: string) =>
    typeof tour_content[key]?.value === "string"
      ? String(tour_content[key].value).trim().slice(0, 10000)
      : "";
  return {
    product,
    summary: text("tour-summary") || product.description,
    duration: text("tour-duration"),
    meeting: text("tour-meeting-point"),
    itinerary: text("tour-itinerary")
      .split(/\n\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean),
    included: text("tour-included")
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean),
    excluded: text("tour-excluded")
      .split(/\n/)
      .map((s) => s.trim())
      .filter(Boolean),
    policy: text("tour-policy"),
  };
});
