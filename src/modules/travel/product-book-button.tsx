"use client";
import { useCatalog } from "@/components/catalog/catalog-context";
import { useT } from "@/components/content";
import type { Product } from "@/lib/types";
import type { BookingDraft } from "./search";

export function ProductBookButton({
  product,
  initialValues,
  label,
  className = "public-primary-button w-full",
}: {
  product: Product;
  initialValues?: BookingDraft;
  label?: string;
  className?: string;
}) {
  const catalog = useCatalog();
  const t = useT();
  return (
    <button
      type="button"
      className={`relative z-20 ${className}`}
      onClick={() => catalog.open(product, initialValues)}
    >
      {label ||
        (product.price == null
          ? t.common.requestQuote
          : product.type === "hotel"
            ? t.hotels.viewRoomsBook
            : product.type === "combo"
              ? t.home.bookCombo
              : t.home.bookTour)}
    </button>
  );
}
