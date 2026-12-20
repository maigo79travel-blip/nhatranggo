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
  image: string;
  description: string;
};

export const listPublicHotelRooms = cache(
  async (id: string, arrival?: string, checkout?: string) =>
    (
      await db.query<PublicHotelRoom>(
        `SELECT r.id,r.title,CASE WHEN $2::date IS NULL OR $3::date IS NULL OR r.stock IS NULL THEN true
       ELSE r.stock>room_peak(r.id,$2::date,$3::date) END AS available,CASE WHEN p.price_verified AND r.supply_verified AND r.price_verified THEN r.price END AS price,r.capacity,r.image,r.description
     FROM rooms r JOIN products p ON p.id=r.product_id
     WHERE r.product_id=$1 AND r.active AND r.stock IS DISTINCT FROM 0 AND p.type='hotel' AND ${publicProductWhere}
     ORDER BY r.price NULLS LAST,r.title,r.id`,
        [id, arrival, checkout],
      )
    ).rows,
);

export const getHotelDetail = cache(async (id: string, locale: Locale) => {
  const product = await getPublicDetail("hotel", id, locale);
  if (!product) return;
  return { product, rooms: await listPublicHotelRooms(id) };
});
