import type { Product } from "@/lib/types";

export const hotelServicesField = {
  key: "hotel-services",
  label: "Dịch vụ bổ sung",
  hint: "Mỗi dòng ghi một dịch vụ và điều kiện áp dụng. Các tiện ích trên thẻ khách sạn đã được hiển thị tự động.",
  rows: 5,
} as const;

export const hotelDetailFields = [
  {
    key: "hotel-amenities",
    label: "Tiện ích nổi bật",
    hint: "Mỗi dòng một tiện ích. Hai dòng đầu hiển thị trên trang chủ.",
    rows: 4,
  },
  hotelServicesField,
  {
    key: "hotel-policy",
    label: "Chính sách lưu trú",
    hint: "Ghi giờ nhận và trả phòng, chính sách trẻ em, phụ thu và hủy phòng.",
    rows: 5,
  },
  {
    key: "hotel-meals",
    label: "Bữa ăn",
    hint: "Ghi rõ bữa ăn bao gồm trong giá và điều kiện áp dụng.",
    rows: 2,
  },
] as const;

export function hotelDisplayDetails(product: Product) {
  const named = (key: string) => {
    const entry = product.content?.[key];
    return entry?.kind === "text" && typeof entry.value === "string"
      ? entry.value.trim()
      : "";
  };
  const amenities = named("hotel-amenities")
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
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
    amenities: amenities.length
      ? amenities
      : (homeCard ? [5, 6, 7] : [9 + shift, 10 + shift, 11 + shift])
          .map(text)
          .filter(Boolean),
    policy: named("hotel-policy") || (homeCard ? "" : text(12 + shift)),
    mealNote: named("hotel-meals") || (homeCard ? "" : text(14 + shift)),
    unit: text(homeCard ? 10 : 13 + shift),
    cta: text(homeCard ? 11 : 15 + shift),
  };
}
