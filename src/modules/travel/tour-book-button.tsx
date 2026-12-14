"use client";
import { useCatalog } from "@/components/catalog/catalog-context";
import { useT } from "@/components/content";
import type { Product } from "@/lib/types";
export function TourBookButton({ product }: { product: Product }) {
  const catalog = useCatalog();
  const t = useT();
  return (
    <button
      type="button"
      className="public-primary-button w-full"
      onClick={() => catalog.open(product)}
    >
      {product.price == null ? t.common.requestQuote : t.home.bookTour}
    </button>
  );
}
