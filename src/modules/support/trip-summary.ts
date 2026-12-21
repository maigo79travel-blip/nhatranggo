import { formatMoney } from "@/lib/i18n/format";
import type { Messages } from "@/lib/i18n/types";
import type { Locale } from "@/lib/locale";

export type TripSummaryInput = {
  kind: "transfer" | "tour" | "hotel" | "combo";
  requestId?: string;
  serviceTitle: string;
  routeLabel?: string;
  vehicleLabel?: string;
  roundTrip?: boolean;
  date?: string;
  departureTime?: string;
  returnDate?: string;
  returnTime?: string;
  pickupAddress?: string;
  dropoffAddress?: string;
  distanceKm?: number | null;
  flightNumber?: string;
  guests?: number | string;
  bags?: number | string;
  referencePrice?: number | null;
  nightSurcharge?: number | null;
  customerName?: string;
  phone?: string;
  notes?: string;
};

export function formatTripSummary(
  data: TripSummaryInput,
  t: Messages,
  locale: Locale,
) {
  const heading =
    data.kind === "transfer"
      ? t.booking.transferTitle
      : data.kind === "tour"
        ? t.booking.tourTitle
        : data.kind === "combo"
          ? t.home.bookCombo
          : t.booking.title;

  const lines: string[] = [`[${heading}] ${data.serviceTitle}`];

  if (data.requestId) {
    lines.push(`${t.booking.requestCode} ${data.requestId}`);
  }
  if (data.routeLabel) {
    lines.push(`${t.transfers.routeCol}: ${data.routeLabel}`);
  }
  if (data.vehicleLabel) {
    lines.push(`${t.transfers.fleetLabel}: ${data.vehicleLabel}`);
  }
  if (data.kind === "transfer") {
    lines.push(
      `${t.transfers.tripTypeAria}: ${data.roundTrip ? t.transfers.roundTrip : t.transfers.oneWay}`,
    );
  }
  if (data.date) {
    const timePart = data.departureTime ? ` ${data.departureTime}` : "";
    lines.push(
      `${data.kind === "hotel" ? t.booking.checkIn : t.booking.useDate}: ${data.date}${timePart}`,
    );
  }
  if (data.returnDate) {
    const returnTimePart = data.returnTime ? ` ${data.returnTime}` : "";
    const label =
      data.kind === "hotel" ? t.booking.checkOut : t.booking.returnDate;
    lines.push(`${label}: ${data.returnDate}${returnTimePart}`);
  }
  if (data.pickupAddress) {
    lines.push(`${t.transfers.pickupAddress}: ${data.pickupAddress}`);
  }
  if (data.dropoffAddress) {
    lines.push(`${t.transfers.dropoffAddress}: ${data.dropoffAddress}`);
  }
  if (data.distanceKm != null) {
    lines.push(
      `${t.transfers.distanceLabel}: ${data.distanceKm.toLocaleString(locale)} km`,
    );
  }
  if (data.flightNumber) {
    lines.push(`${t.booking.flightNumber}: ${data.flightNumber}`);
  }
  if (data.guests != null && String(data.guests) !== "") {
    lines.push(`${t.booking.guests}: ${data.guests}`);
  }
  if (
    data.kind === "transfer" &&
    data.bags != null &&
    String(data.bags) !== ""
  ) {
    lines.push(`${t.transfers.bags}: ${data.bags}`);
  }
  if (data.referencePrice != null) {
    const nightNote =
      data.nightSurcharge && data.nightSurcharge > 0
        ? ` (${t.transfers.nightFee}: ${formatMoney(data.nightSurcharge, locale)})`
        : "";
    const unit =
      data.kind === "hotel"
        ? ` ${t.booking.perNight}`
        : data.kind === "tour" || data.kind === "combo"
          ? ` ${t.tours.perGuest}`
          : "";
    lines.push(
      `${t.booking.refPrice} ${formatMoney(data.referencePrice, locale)}${unit}${nightNote}`,
    );
  } else {
    lines.push(`${t.booking.refPrice} ${t.common.requestQuote}`);
  }
  if (data.customerName) {
    lines.push(`${t.booking.fullName}: ${data.customerName}`);
  }
  if (data.phone) {
    lines.push(`${t.booking.phone}: ${data.phone}`);
  }
  if (data.notes) {
    lines.push(`${t.support.notes}: ${data.notes}`);
  }
  return lines.join("\n");
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to textarea copy below for restricted webviews.
  }
  const previous = document.activeElement;
  const textarea = document.createElement("textarea");
  try {
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.tabIndex = -1;
    const container = previous?.closest("dialog[open]") ?? document.body;
    container.appendChild(textarea);
    textarea.focus({ preventScroll: true });
    textarea.select();
    const ok = document.execCommand("copy");
    return ok;
  } catch {
    return false;
  } finally {
    textarea.remove();
    if (previous instanceof HTMLElement)
      previous.focus({ preventScroll: true });
  }
}
