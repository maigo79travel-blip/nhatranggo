import type { Product } from "@/lib/types";

export function hotelDisplayDetails(product: Product) {
  const text = (index: number) => {
    const entry = product.content?.[`field-${String(index).padStart(3, "0")}`];
    return entry?.kind === "text" && typeof entry.value === "string"
      ? entry.value.trim()
      : "";
  };
  const homeCard = product.collection_id === "home-collection-2";
  const secondBadge = product.content?.["field-016"]?.kind === "text";
  const shift = secondBadge ? 1 : 0;
  const starLabel = homeCard ? "" : text(6 + shift);
  return {
    tags: (homeCard ? [3, 4] : secondBadge ? [4, 5] : [4])
      .map(text)
      .filter((tag) => tag && !tag.includes("%")),
    starLabel,
    stars: Number(starLabel.match(/^([1-5])\b/)?.[1]),
    amenities: (homeCard ? [5, 6, 7] : [9 + shift, 10 + shift, 11 + shift])
      .map(text)
      .filter(Boolean),
    policy: homeCard ? "" : text(12 + shift),
    mealNote: homeCard ? "" : text(14 + shift),
    unit: text(homeCard ? 10 : 13 + shift),
    cta: text(homeCard ? 11 : 15 + shift),
  };
}
