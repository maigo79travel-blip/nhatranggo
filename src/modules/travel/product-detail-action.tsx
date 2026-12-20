import Link from "next/link";
import { useSiteData } from "@/components/content";
import { Icon } from "@/components/ui/icon";
import type { Product } from "@/lib/types";
import { hotelDetailCopy } from "./hotel-detail-copy";
import { productDetailHref } from "./product-detail-href";
import type { BookingDraft } from "./search";
import { tourDetailCopy } from "./tour-detail-copy";

export function ProductDetailAction({
  product,
  draft,
}: {
  product: Product;
  draft?: BookingDraft;
}) {
  const { locale } = useSiteData();
  const href = productDetailHref(product, draft);
  if (!href) return null;
  const tour = product.type === "tour";
  const label = tour
    ? tourDetailCopy[locale].details
    : hotelDetailCopy[locale].hotelDetails;
  return (
    <Link
      href={tour ? href + "#lich-trinh" : href + "#gioi-thieu"}
      aria-label={label + " · " + product.title}
      className="relative z-20 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
    >
      {label}
      <Icon name="chevron_right" size={18} />
    </Link>
  );
}
