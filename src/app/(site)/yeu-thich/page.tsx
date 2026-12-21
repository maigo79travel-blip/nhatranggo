import { getPublicLocale } from "@/lib/catalog";
import { db } from "@/lib/db";
import { publicProductWhere } from "@/modules/travel/product-visibility";
import { Library } from "@/modules/travel/library";
import { libraryText } from "@/modules/travel/library-text";
export async function generateMetadata() {
  return {
    title: libraryText[await getPublicLocale()][6],
    robots: { index: false },
  };
}
export default async function Page() {
  const locale = await getPublicLocale();
  const { rows } = await db.query<{
    id: string;
    title: string;
    image: string;
    type: string;
  }>(
    `SELECT p.id,p.type,p.image,COALESCE(t.value->>'title',p.title) AS title FROM products p LEFT JOIN translations t ON t.entity='product' AND t.entity_key=p.id AND t.locale=$1 WHERE p.type IN ('hotel','tour','combo') AND ${publicProductWhere} ORDER BY p.position,p.id`,
    [locale],
  );
  return <Library items={rows} />;
}
