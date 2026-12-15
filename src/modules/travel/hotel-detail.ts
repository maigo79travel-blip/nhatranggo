import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Locale } from "@/lib/locale";
import type { Product } from "@/lib/types";
import { publicProductFields, publicProductWhere } from "./product-visibility";

export type PublicHotelRoom = {
  id: string;
  title: string;
  price: number | null;
  capacity: number;
  image: string;
  description: string;
};

export const listPublicHotelRooms = cache(
  async (id: string) =>
    (
      await db.query<PublicHotelRoom>(
        `SELECT r.id,r.title,CASE WHEN p.price_verified AND r.supply_verified AND r.price_verified THEN r.price END AS price,r.capacity,r.image,r.description
     FROM rooms r JOIN products p ON p.id=r.product_id
     WHERE r.product_id=$1 AND r.active AND p.type='hotel' AND ${publicProductWhere}
     ORDER BY r.price NULLS LAST,r.title,r.id`,
        [id],
      )
    ).rows,
);

export const getHotelDetail = cache(async (id: string, locale: Locale) => {
  if (!id || id.length > 100) return;
  const {
    rows: [product],
  } = await db.query<Product>(
    `SELECT ${publicProductFields()}
     FROM products p LEFT JOIN translations t
       ON t.entity='product' AND t.entity_key=p.id AND t.locale=$2
     WHERE p.id=$1 AND p.type='hotel' AND ${publicProductWhere}`,
    [id, locale],
  );
  if (!product) return;
  return { product, rooms: await listPublicHotelRooms(id) };
});
