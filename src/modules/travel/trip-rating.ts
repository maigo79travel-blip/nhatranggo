import type { Product } from "@/lib/types";
export function reviewSource(product: Product) {
  const source = product.content?.["tour-review-source"]?.value;
  return typeof source === "string" ? source.trim() : "";
}
export function hasRating(product: Product) {
  return (
    product.rating > 0 && (product.type !== "combo" || !!reviewSource(product))
  );
}
