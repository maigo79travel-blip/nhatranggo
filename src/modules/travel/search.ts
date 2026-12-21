import type { Product } from "@/lib/types";

export type BookingDraft = {
  roomId?: string;
  date?: string;
  departureTime?: string;
  returnTime?: string;
  flightNumber?: string;
  maxGuests?: number;
  returnPrice?: number;
  notes?: string;
  returnDate?: string;
  roomCount?: number;
  childAges?: string;
  guests?: number;
  pickup?: string;
  dropoff?: string;
  pickupCode?: string;
  dropoffCode?: string;
  vehicle?: string;
  vehicleLabel?: string;
  roundTrip?: boolean;
  unpricedTransfer?: boolean;
  unpricedTour?: boolean;
  routeCategory?: "airport" | "local" | "intercity";
};
export function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
export function productSearchBlob(product: Product) {
  return normalizeSearch(
    [
      product.search_text,
      product.title,
      product.location,
      product.description,
      ...(product.amenity_items ?? []).map((item) => item.title),
      ...Object.values(product.content || {})
        .filter((entry) => entry.kind === "text")
        .map((entry) => String(entry.value)),
    ].join(" "),
  );
}
export function productCardMatchesTerms(
  card: HTMLElement,
  products: readonly Product[],
  terms: readonly string[],
) {
  if (terms.length === 0) return true;
  const product = products.find((p) => p.id === card.dataset.productId);
  const text =
    `${product?.search_text ?? ""} ${product?.title ?? ""} ${card.textContent ?? ""}`.toLowerCase();
  return terms.some((term) => text.includes(term));
}
export function matchesSearch(value: string, query: string) {
  const terms = query.split(/[,;]/).map(normalizeSearch).filter(Boolean);
  const text = normalizeSearch(value);
  return !terms.length || terms.some((term) => text.includes(term));
}
export function vietnamToday() {
  return new Date().toLocaleDateString("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
}
export function nextDate(value: string) {
  return new Date(new Date(value + "T00:00:00Z").getTime() + 86400000)
    .toISOString()
    .slice(0, 10);
}
export function bookingDraft(
  params: Record<string, string | undefined>,
): BookingDraft {
  const validDate = (date: string | undefined) =>
    Boolean(
      date &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      !Number.isNaN(Date.parse(date)) &&
      new Date(date).toISOString().slice(0, 10) === date &&
      date >= vietnamToday(),
    );
  const draft: BookingDraft = {};
  if (validDate(params.date)) draft.date = params.date;
  if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(params.departureTime || ""))
    draft.departureTime = params.departureTime;
  if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(params.returnTime || ""))
    draft.returnTime = params.returnTime;
  if (
    validDate(params.returnDate) &&
    draft.date &&
    (params.returnDate! > draft.date ||
      (params.returnDate === draft.date &&
        draft.departureTime &&
        draft.returnTime &&
        draft.returnTime > draft.departureTime))
  )
    draft.returnDate = params.returnDate;
  const guests = Number(params.guests);
  if (Number.isInteger(guests) && guests >= 1 && guests <= 100)
    draft.guests = guests;
  const count = Number(params.roomCount);
  if (Number.isInteger(count) && count > 1 && count <= (draft.guests ?? 2))
    draft.roomCount = count;
  if (
    params.childAges &&
    /^(?:[0-9]|1[0-7])(?:,(?:[0-9]|1[0-7]))*$/.test(params.childAges) &&
    params.childAges.split(",").length <=
      (draft.guests ?? 2) - (draft.roomCount ?? 1)
  )
    draft.childAges = params.childAges;
  return draft;
}
