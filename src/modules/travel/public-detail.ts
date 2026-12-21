import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { Locale } from "@/lib/locale";
import type { Product } from "@/lib/types";
import { publicProductFields, publicProductWhere } from "./product-visibility";

export const getPublicDetail = cache(
  async (type: "hotel" | "combo", id: string, locale: Locale) => {
    if (!id || id.length > 100) return;
    const {
      rows: [product],
    } = await db.query<Product>(
      `SELECT ${publicProductFields("p.price", "$2")}
     FROM products p LEFT JOIN translations t
       ON t.entity='product' AND t.entity_key=p.id AND t.locale=$2
     WHERE p.id=$1 AND p.type=$3 AND ${publicProductWhere}`,
      [id, locale, type],
    );
    return product;
  },
);
