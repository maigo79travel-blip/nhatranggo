import "server-only";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Product, ContentEntry } from "@/lib/types";
import type { Locale } from "@/lib/locale";
import { publicProductFields, publicProductWhere } from "./product-visibility";
import { tourDetailFields } from "./tour-detail-fields";

export const getTourDetail = cache(
  async (id: string, locale: Locale, type: "tour" | "combo" = "tour") => {
    if (!id || id.length > 100) return;
    const {
      rows: [row],
    } = await db.query<
      Product & {
        scheduled: boolean;
        tour_content: Record<string, ContentEntry>;
      }
    >(
      `SELECT ${publicProductFields("p.price", "$2")}, EXISTS(SELECT 1 FROM departures d WHERE d.product_id=p.id AND d.supply_verified) AS scheduled,
      (SELECT COALESCE(jsonb_object_agg(entry.key, entry.value),'{}'::jsonb)
       FROM jsonb_each(COALESCE(p.content,'{}'::jsonb) || COALESCE(t.value->'content','{}'::jsonb)) AS entry
       WHERE entry.key=ANY($3::text[]) AND entry.value->>'kind'='text') AS tour_content
     FROM products p LEFT JOIN translations t ON t.entity='product' AND t.entity_key=p.id AND t.locale=$2
     WHERE p.id=$1 AND p.type=$4 AND ${publicProductWhere}`,
      [id, locale, tourDetailFields.map(({ key }) => key), type],
    );
    if (!row) return;
    const { scheduled, tour_content, ...product } = row;
    const text = (key: string) =>
      typeof tour_content[key]?.value === "string"
        ? String(tour_content[key].value).trim().slice(0, 10000)
        : "";
    const legacy = (key: string) => {
      const entry =
        product.collection_id === "home-collection-1"
          ? product.content?.[key]
          : undefined;
      return entry?.kind === "text" && typeof entry.value === "string"
        ? entry.value.trim()
        : "";
    };
    return {
      scheduled: type === "tour" && scheduled,
      frequency: legacy("field-005"),
      product,
      photos: text("tour-gallery")
        .split("\n")
        .map((line) => line.trim())
        .map((url) => (isPublicImageUrl(url) ? url : "")),
      summary: text("tour-summary") || product.description,
      duration: text("tour-duration") || legacy("field-004"),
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
  },
);
