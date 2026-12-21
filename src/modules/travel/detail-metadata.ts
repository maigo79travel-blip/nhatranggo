import { siteOrigin } from "@/lib/site-origin";
import { isPublicImageUrl } from "@/lib/content-attributes";
import type { Product } from "@/lib/types";
import { productDetailHref } from "./product-detail-href";
export function detailMetadata(product: Product, summary: string) {
  const url = new URL(productDetailHref(product)!, siteOrigin()).href;
  const title = product.title,
    description = summary.trim().slice(0, 160) || title;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images: isPublicImageUrl(product.image)
        ? [new URL(product.image, siteOrigin()).href]
        : [],
    },
  };
}
