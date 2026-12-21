import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Locale } from "@/lib/locale";
import { getPublicDetail } from "./public-detail";
import { publicProductWhere } from "./product-visibility";

export type PublicHotelRoom = {
  id: string;
  title: string;
  price: number | null;
  capacity: number;
  available: boolean;
  remaining: number | null;
  image: string;
  description: string;
  amenities: string;
  amenity_items: import("./amenities").Amenity[];
  gallery: string;
  stay_rules: string;
};

export const listPublicHotelRooms = cache(
  async (
    id: string,
    arrival?: string,
    checkout?: string,
    locale: Locale = "vi",
  ) =>
    (
      await db.query<Omit<PublicHotelRoom, "available">>(
        `SELECT r.id,r.title,CASE WHEN $2::date IS NULL OR $3::date IS NULL THEN r.stock ELSE r.stock-room_peak(r.id,$2::date,$3::date) END AS remaining,CASE WHEN p.price_verified AND r.supply_verified AND r.price_verified THEN r.price END AS price,r.capacity,r.image,r.description,r.gallery,extra_amenities(r.amenities,r.amenity_ids) AS amenities,public_amenities(r.amenity_ids,$4) AS amenity_items,r.stay_rules
     FROM rooms r JOIN products p ON p.id=r.product_id
     WHERE r.product_id=$1 AND r.active AND r.stock IS DISTINCT FROM 0 AND p.type='hotel' AND ${publicProductWhere}
     ORDER BY r.price NULLS LAST,r.title,r.id`,
        [id, arrival, checkout, locale],
      )
    ).rows.map((r) => ({
      ...r,
      available: r.remaining === null || r.remaining > 0,
    })),
);

export const getHotelDetail = cache(
  async (id: string, locale: Locale, arrival?: string, checkout?: string) => {
    const product = await getPublicDetail("hotel", id, locale);
    if (!product) return;
    return {
      product,
      rooms: await listPublicHotelRooms(id, arrival, checkout, locale),
    };
  },
);
