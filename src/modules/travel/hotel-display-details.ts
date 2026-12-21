import { amenityLabels } from "./amenities";
import type { Product } from "@/lib/types";

export const hotelPolicyOptions = {
  "free-cancel": "Miễn phí hủy phòng trước 48h",
  "zero-deposit": "Giữ chỗ không cần đặt cọc",
} as const;
export function confirmedPolicies(product: Product) {
  const entry = product.content?.["hotel-policy-options"];
  const values = entry?.kind === "text" ? String(entry.value).split(",") : [];
  return (
    Object.keys(hotelPolicyOptions) as (keyof typeof hotelPolicyOptions)[]
  ).filter((key) => values.includes(key));
}
export const hotelServicesField = {
  key: "hotel-services",
  label: "Dịch vụ bổ sung",
  hint: "Mỗi dòng ghi một dịch vụ và điều kiện áp dụng. Các tiện ích trên thẻ khách sạn đã được hiển thị tự động.",
  rows: 5,
} as const;

export const hotelDetailFields = [
  {
    key: "hotel-reviews",
    label: "Nhận xét khách đã xác minh",
    hint: "Chỉ đăng nội dung được phép công khai. Mỗi đoạn cách nhau một dòng trống, ghi kèm nguồn và ngày.",
    rows: 6,
  },
  {
    key: "hotel-stars",
    label: "Hạng sao",
    hint: "Ví dụ 5 sao. Để trống nếu chưa được xếp hạng.",
    rows: 1,
  },
  {
    key: "hotel-review-label",
    label: "Nhận xét tổng hợp",
    hint: "Dùng nhận xét đã xác thực, ví dụ Rất tốt.",
    rows: 1,
  },
  {
    key: "hotel-review-count",
    label: "Số lượt đánh giá",
    hint: "Ví dụ 128 đánh giá. Để trống khi chưa có dữ liệu.",
    rows: 1,
  },
  {
    key: "hotel-amenities",
    label: "Tiện ích nổi bật",
    hint: "Ghi thêm tiện ích riêng, mỗi dòng một mục. Trang chủ ưu tiên hai tiện nghi đầu tiên trong danh mục.",
    rows: 4,
  },
  hotelServicesField,
  {
    key: "hotel-gallery",
    label: "Thư viện ảnh khách sạn",
    hint: "Mỗi dòng một đường dẫn ảnh. Ảnh bìa và ảnh các hạng phòng được thêm tự động.",
    rows: 5,
  },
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

// Older cards store these values in numbered slots, which vary by template.
export function hotelCardSlots(product: Product): Record<string, string> {
  if (product.collection_id !== "hotels-collection-1") return {};
  const offset = product.content?.["field-016"]?.kind === "text" ? 1 : 0;
  const slot = (i: number) => "field-" + String(i + offset).padStart(3, "0");
  return {
    "hotel-stars": slot(6),
    "hotel-review-label": slot(7),
    "hotel-review-count": slot(8),
    "hotel-policy": slot(12),
    "hotel-meals": slot(14),
  };
}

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
  const amenitySlots = (
    homeCard ? [5, 6, 7] : [9 + shift, 10 + shift, 11 + shift]
  ).map((i) => "field-" + String(i).padStart(3, "0"));
  const slots = hotelCardSlots(product);
  const detail = (key: string) => named(slots[key] ?? key);
  const starLabel = detail("hotel-stars");
  return {
    tags: (homeCard ? [3, 4] : secondBadge ? [4, 5] : [4])
      .map(text)
      .filter((tag) => tag && !tag.includes("%")),
    gallery: named("hotel-gallery")
      .split("\n")
      .map((url) => url.trim())
      .filter(Boolean),
    reviewSummary: [detail("hotel-review-label"), detail("hotel-review-count")]
      .filter(Boolean)
      .join(" · "),
    starLabel,
    stars: Number(
      starLabel.match(/^([1-5])(?!\d)/)?.[1] ??
        product.verified_stars ??
        undefined,
    ),
    amenitySlots,
    amenities: amenityLabels(
      product.amenity_items,
      product.content?.["hotel-amenities"] || product.amenity_items?.length
        ? amenities
        : amenitySlots.map(named).filter(Boolean),
    ),
    policy: named("hotel-policy") || detail("hotel-policy"),
    mealNote: named("hotel-meals") || detail("hotel-meals"),
    unit: text(homeCard ? 10 : 13 + shift),
    cta: text(homeCard ? 11 : 15 + shift),
  };
}
