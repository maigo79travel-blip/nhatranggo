import Link from "next/link";
import { db } from "@/lib/db";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { publicProductWhere } from "./product-visibility";
import { productDetailHref } from "./product-detail-href";
import { libraryText } from "./library-text";
import type { Locale } from "@/lib/locale";
import type { Product } from "@/lib/types";
import { Remember } from "./library";
export async function Related({
  product,
  locale,
}: {
  product: Product;
  locale: Locale;
}) {
  const { rows } = await db.query<
    Pick<Product, "id" | "title" | "type" | "image">
  >(
    `SELECT p.id,p.type,p.image,COALESCE(t.value->>'title',p.title) AS title FROM products p LEFT JOIN translations t ON t.entity='product' AND t.entity_key=p.id AND t.locale=$1 WHERE p.id<>$2 AND p.type IN ('hotel','tour','combo') AND ${publicProductWhere} ORDER BY (p.destination_id=$3) DESC NULLS LAST,(p.type=$4) DESC,p.position,p.id LIMIT 3`,
    [locale, product.id, product.destination_id ?? null, product.type],
  );
  return (
    <>
      <Remember id={product.id} />
      {rows.length > 0 && (
        <section className="mt-10 border-t border-border-subtle pt-6">
          <h2 className="mb-4 text-2xl font-bold">{libraryText[locale][2]}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {rows.map((p) => (
              <Link
                prefetch={false}
                key={p.id}
                href={productDetailHref(p)!}
                className="flex items-center gap-3 font-bold hover:text-primary sm:block"
              >
                {isPublicImageUrl(p.image) && (
                  <img
                    src={p.image}
                    alt=""
                    loading="lazy"
                    className="aspect-[1.5] w-24 rounded-xl object-cover sm:mb-3 sm:aspect-[2.2] sm:w-full"
                  />
                )}
                {p.title}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
