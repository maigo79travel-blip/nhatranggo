"use client";
import { useEffect, useState, type FormEvent } from "react";
import type { BookingDraft } from "@/modules/travel/search";
import { nextDate } from "@/modules/travel/search";
import type { Product } from "@/lib/types";
import { formatMoney } from "@/lib/i18n/format";
import { useSiteData, useT } from "@/components/content";
import { CustomSelect } from "@/components/ui/custom-select";
import { RequestReceipt } from "@/modules/support/request-receipt";
import { transferLegPrice, transferTerms } from "@/modules/travel/transfer-pricing";
import { useRouter } from "next/navigation";
import { requestSearchHref } from "@/modules/travel/service-routes";
import { DialogField } from "./dialog-field";

type SubmitBooking = (values: Record<string, FormDataEntryValue>) => Promise<{
  id: string;
  message: string;
}>;

const submitPublicBooking: SubmitBooking = async (values) => {
  const response = await fetch("/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
};

export function BookingDialogContent({
  product,
  onError,
  initialValues = {},
  submitBooking = submitPublicBooking,
}: {
  product: Product;
  initialValues?: BookingDraft;
  onError: (msg: string) => void;
  submitBooking?: SubmitBooking;
}) {
  const { locale, transferRoutes } = useSiteData();
  const t = useT();
  const router = useRouter();
  const roundTrip =
    product.type === "transfer" && initialValues.returnPrice != null;
  const [date, setDate] = useState(initialValues.date || "");
  const [pickupTime, setPickupTime] = useState(initialValues.departureTime ?? "");
  const [inboundTime, setInboundTime] = useState(initialValues.returnTime ?? "");
  const [roomId, setRoomId] = useState("");
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const [details, setDetails] = useState<{
    rooms: {
      id: string;
      title: string;
      price: number | null;
      capacity: number;
    }[];
    departures: { date: string }[];
    maxGuests?: number;
  }>({ rooms: [], departures: [] });
  const [loading, setLoading] = useState(initialValues.maxGuests == null);
  const [detailError, setDetailError] = useState("");
  const rooms = submitBooking === submitPublicBooking ? details.rooms : details.rooms.filter((item) => item.price != null);
  const room = rooms.find((item) => item.id === roomId);
  const maxGuests =
    initialValues.maxGuests ?? details.maxGuests ?? room?.capacity;
  const route = product.id.split("-")[1];
  const direction = transferRoutes.find((item) => item.code === route);
  const reverse = direction ? direction.dropoff + "_" + direction.pickup : route;
  const outbound = product.price == null ? null : transferLegPrice(route, product.price, pickupTime);
  const inbound = roundTrip && transferLegPrice(reverse, initialValues.returnPrice!, inboundTime);
  const referencePrice = product.type === "transfer" && outbound ? outbound.total + (inbound ? inbound.total : 0) :
    (room ? room.price : product.price);
  useEffect(() => {
    if (initialValues.maxGuests != null) return;
    const controller = new AbortController();
    setDetailError("");
    setLoading(true);
    void fetch("/api/products/" + encodeURIComponent(product.id), {
      signal: controller.signal,
    })
      .then(async (result) => {
        const body = await result.json();
        if (!result.ok) throw Error(body.error);
        if (!controller.signal.aborted) setDetails(body);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setDetailError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [product.id, initialValues.maxGuests]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || loading || detailError) return;
    setBusy(true);
    try {
      const values = Object.fromEntries(
        [...new FormData(event.currentTarget)].filter(
          ([, value]) => value !== "",
        ),
      );
      const result = await submitBooking({ ...values, productId: product.id });
      setSuccess(result.id);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h3 className="text-title-md mb-2">{product.title}</h3>
      <p className="text-primary font-bold mb-3">
        {referencePrice == null ? t.common.requestQuote : <>{t.booking.refPrice} {formatMoney(referencePrice, locale)} /{" "}
        {roundTrip
          ? t.booking.unitRoundTrip
          : product.type === "hotel"
            ? t.booking.unitHotel
            : product.type === "transfer"
              ? t.booking.unitTransfer
              : t.booking.unitDefault}</>}
      </p>

      {product.type === "transfer" && outbound && <div className="mb-3 text-body-sm" aria-live="polite">
        <p>{t.transfers.baseFare} {formatMoney(outbound.basePrice + (inbound ? inbound.basePrice : 0), locale)} · {t.transfers.nightFee} {formatMoney(outbound.nightSurcharge + (inbound ? inbound.nightSurcharge : 0), locale)}</p>
        <p>{transferTerms(route, t.transfers)}</p>
      </div>}
      {detailError && (
        <p role="alert" className="text-error">
          {detailError}. {t.booking.reopenHint}
        </p>
      )}
      {success ? (
        <div
          role="status"
          className="bg-secondary/10 rounded-xl p-4 whitespace-pre-line"
        >
          {submitBooking === submitPublicBooking ? <RequestReceipt id={success}/> : <p>{t.booking.requestCode} {success}</p>}
        </div>
      ) : (
        <form className="space-y-2.5" onSubmit={handleSubmit}>
          {product.type === "hotel" && !!rooms.length && (
            <div className="block">
              <span className="mb-1 block text-body-sm">{t.booking.roomType}</span>
              <CustomSelect
                name="roomId"
                ariaLabel={t.booking.roomType}
                required
                searchable={rooms.length > 5}
                searchPlaceholder={t.booking.searchRoom}
                value={roomId}
                onChange={(id) => {
                  const selected = rooms.find((item) => item.id === id);
                  if (selected && selected.price == null) {
                    router.push(requestSearchHref("hotel", {
                      productId: product.id, q: `${product.title} · ${selected.title}`.slice(0, 300),
                      date, returnDate: initialValues.returnDate ?? "", guests: String(initialValues.guests ?? 2),
                    }));
                  } else setRoomId(id);
                }}
                placeholder={t.booking.selectRoom}
                buttonClassName="w-full rounded-lg border border-border-default bg-white p-2 text-sm text-on-surface"
                options={[
                  { value: "", label: t.booking.selectRoom },
                  ...rooms.map((room) => ({
                    value: room.id,
                    label: `${room.title} · ${room.price == null ? t.common.requestQuote : formatMoney(room.price, locale) + " " + t.booking.perNight} · ${t.booking.maxGuests} ${room.capacity} ${t.hotels.guestUnit}`,
                  })),
                ]}
              />
            </div>
          )}
          <DialogField
            label={t.booking.fullName}
            name="name"
            autoComplete="name"
            required
            minLength={2}
          />
          <DialogField
            label={t.booking.phone}
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            pattern="(0|\+84)[0-9]{9,10}"
          />
          {!!details.departures.length && (
            <p className="text-body-md">
              {t.booking.departures} {details.departures.map((d) => d.date).join(", ")}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <DialogField
              label={
                product.type === "hotel" ? t.booking.checkIn : t.booking.useDate
              }
              value={date}
              onChange={(e) => setDate(e.target.value)}
              name="date"
              type="date"
              required
              min={new Date().toLocaleDateString("sv-SE", {
                timeZone: "Asia/Ho_Chi_Minh",
              })}
            />
            {product.type === "hotel" && (
              <DialogField
                label={t.booking.checkOut}
                defaultValue={initialValues.returnDate}
                min={date ? nextDate(date) : undefined}
                name="returnDate"
                type="date"
                required
              />
            )}
            {product.type === "transfer" && (
              <DialogField
                label={t.booking.pickupTime}
                name="departureTime"
                value={pickupTime} onChange={(event) => setPickupTime(event.target.value)}
                type="time"
                required
              />
            )}
            <div className={product.type === "hotel" ? "col-span-2" : ""}>
              <DialogField
                label={t.booking.guests}
                name="guests"
                type="number"
                defaultValue={initialValues.guests ?? 2}
                required
                min="1"
                max={maxGuests ?? 100}
              />
            </div>
          </div>
          {roundTrip && (
            <div className="grid grid-cols-2 gap-3">
              <DialogField
                label={t.booking.returnDate}
                type="date"
                name="returnDate"
                min={date}
                defaultValue={initialValues.returnDate}
                required
              />
              <DialogField
                label={t.booking.returnTime}
                type="time"
                name="returnTime"
                value={inboundTime} onChange={(event) => setInboundTime(event.target.value)}
                required
              />
            </div>
          )}
          {product.type === "transfer" && (
            <>
            <DialogField name="pickupAddress" label={t.transfers.pickupAddress} maxLength={300} required />
            <DialogField name="dropoffAddress" label={t.transfers.dropoffAddress} maxLength={300} required />
            <DialogField name="bags" label={t.transfers.bags} type="number" min={0} max={100} defaultValue={0} required />
            <DialogField
              label={t.booking.flightNumber}
              name="flightNumber"
              maxLength={30}
              pattern="[A-Za-z0-9 \-]*"
              defaultValue={initialValues.flightNumber}
            /></>
          )}
          <label className="block text-body-sm">
            {t.booking.notes}
            <textarea
              name="notes"
              rows={2}
              defaultValue={initialValues.notes}
              maxLength={2000}
              className="block w-full border border-border-default rounded-lg p-2 mt-1"
            />
          </label>
          <p className="text-body-sm text-on-surface-variant">
            {submitBooking === submitPublicBooking
              ? t.booking.publicHint
              : t.booking.adminHint}
          </p>
          <button
            disabled={busy || loading || Boolean(detailError)}
            className="w-full py-3 rounded-xl bg-primary text-white font-bold disabled:opacity-50"
          >
            {busy
              ? t.booking.submitting
              : submitBooking === submitPublicBooking
                ? t.booking.submitPublic
                : t.booking.submitAdmin}
          </button>
        </form>
      )}
    </>
  );
}
