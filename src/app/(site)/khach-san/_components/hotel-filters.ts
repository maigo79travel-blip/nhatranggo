import type { Product } from "@/lib/types";
import { normalizeSearch, productSearchBlob } from "@/modules/travel/search";
import type { HotelSearchState } from "./hotels-hero";

export type ArrayFilterKey = "areas";
export type FilterState = { areas: string[] };
export const emptyFilters: FilterState = { areas: [] };

export const areaKeywords: Record<string, string[]> = {
  "tran-phu": ["tran phu"],
  "bai-dai": ["bai dai", "cam ranh"],
  "hon-tre": ["hon tre", "vinpearl"],
  "pho-tay": ["nguyen thien thuat", "loc tho"],
  "an-vien": ["an vien"],
};

export function matchesFilters(
  product: Product,
  filters: FilterState,
  search: HotelSearchState,
) {
  const text = productSearchBlob(product);

  if (search.query.trim()) {
    const q = normalizeSearch(search.query);
    if (
      !q.includes("nha trang, khanh hoa") &&
      !q.includes("nha trang - khanh hoa")
    ) {
      if (!text.includes(q)) return false;
    }
  }

  const requestedStars = search.category.match(/^([345])-star$/)?.[1];
  if (requestedStars && !text.includes(`${requestedStars} sao`)) return false;
  if (search.category === "resort" && !text.includes("resort")) return false;

  if (filters.areas.length > 0) {
    const hasArea = filters.areas.some((area) =>
      areaKeywords[area]?.some((kw) => text.includes(kw)),
    );
    if (!hasArea) return false;
  }

  return true;
}
