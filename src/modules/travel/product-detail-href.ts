import type { Product } from "@/lib/types";
import type { BookingDraft } from "./search";

function withDraft(path: string, draft?: BookingDraft) {
  const query = new URLSearchParams();
  if (draft?.date) query.set("date", draft.date);
  if (draft?.returnDate) query.set("returnDate", draft.returnDate);
  if (draft?.guests) query.set("guests", String(draft.guests));
  if (draft?.roomCount) query.set("roomCount", String(draft.roomCount));
  if (draft?.childAges) query.set("childAges", draft.childAges);
  return path + (query.size ? `?${query}` : "");
}

export function hotelRequestHref(id: string, draft: BookingDraft) {
  const path = withDraft(
    `/khach-san/${encodeURIComponent(id)}/dat-phong`,
    draft,
  );
  return draft.roomId
    ? path +
        (path.includes("?") ? "&" : "?") +
        "roomId=" +
        encodeURIComponent(draft.roomId)
    : path;
}

export function comboDetailHref(id: string, draft?: BookingDraft) {
  return withDraft(`/combo/${encodeURIComponent(id)}`, draft);
}

export function hotelDetailHref(id: string, draft?: BookingDraft) {
  return withDraft(`/khach-san/${encodeURIComponent(id)}`, draft);
}

export function roomDetailHref(
  hotelId: string,
  roomId: string,
  draft?: BookingDraft,
) {
  return withDraft(
    `/khach-san/${encodeURIComponent(hotelId)}/phong/${encodeURIComponent(roomId)}`,
    draft,
  );
}

export function productDetailHref(
  product: Pick<Product, "id" | "type">,
  draft?: BookingDraft,
) {
  if (product.type === "combo") return comboDetailHref(product.id, draft);
  if (product.type === "hotel") return hotelDetailHref(product.id, draft);
  if (product.type === "tour")
    return withDraft(
      `/tour-hang-ngay/${encodeURIComponent(product.id)}`,
      draft,
    );
}
