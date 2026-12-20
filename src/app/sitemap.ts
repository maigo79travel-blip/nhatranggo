import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteOrigin } from "@/lib/site-origin";
import { productDetailHref } from "@/modules/travel/product-detail-href";
import { publicProductWhere } from "@/modules/travel/product-visibility";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteOrigin();
  const [products, articles] = await Promise.all([
    db.query<{ id: string; type: string; updated_at: Date }>(
      `SELECT id,type,updated_at FROM products p WHERE p.type IN ('tour','combo','hotel') AND ${publicProductWhere} ORDER BY id`,
    ),
    db.query<{ slug: string; updated_at: Date }>(
      "SELECT slug, updated_at FROM articles WHERE status='published' AND locale='vi' ORDER BY slug",
    ),
  ]);
  return [
    ...[
      "/",
      "/khach-san",
      "/tour-hang-ngay",
      "/xe-dua-don",
      "/fast-track",
      "/blog",
      "/lien-he",
    ].map((path) => ({ url: base + path })),
    ...products.rows.map((p) => ({
      url: base + productDetailHref(p),
      lastModified: p.updated_at,
    })),
    ...articles.rows.map((a) => ({
      url: base + "/blog/" + encodeURIComponent(a.slug),
      lastModified: a.updated_at,
    })),
  ];
}
