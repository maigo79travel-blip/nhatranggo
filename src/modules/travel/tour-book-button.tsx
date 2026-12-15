import { ProductBookButton } from "./product-book-button";
import type { Product } from "@/lib/types";
import type { BookingDraft } from "./search";
export function TourBookButton({
  product,
  initialValues,
}: {
  product: Product;
  initialValues?: BookingDraft;
}) {
  return <ProductBookButton product={product} initialValues={initialValues} />;
}
