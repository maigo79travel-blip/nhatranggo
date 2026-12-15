"use client";
import { useCatalog } from "@/components/catalog/catalog-context";
import { useT } from "@/components/content";
import type { Product } from "@/lib/types";
import type { BookingDraft } from "./search";

export function ProductBookButton({
  product,
  initialValues,
  label,
}: {
  product: Product;
  initialValues?: BookingDraft;
  label?: string;
}) {
  const catalog = useCatalog();
  const t = useT();
  return (
    <button
      type="button"
      className="public-primary-button relative z-20 w-full"
      onClick={() => catalog.open(product, initialValues)}
    >
      {label ||
        (product.price == null
          ? t.common.requestQuote
          : product.type === "hotel"
            ? t.hotels.viewRoomsBook
            : t.home.bookTour)}
    </button>
  );
}
