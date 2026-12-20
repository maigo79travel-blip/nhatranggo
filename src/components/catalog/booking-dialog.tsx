"use client";
import { normalizePhoneInput } from "@/modules/support/phone-input";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { BookingDraft } from "@/modules/travel/search";
import type { TourDeparture } from "@/modules/travel/tour-departure-types";
import { nextDate, vietnamToday } from "@/modules/travel/search";
import type { Product } from "@/lib/types";
import { formatMoney, intlLocaleFor } from "@/lib/i18n/format";
import { useSiteData, useT } from "@/components/content";
import type { Coordinates } from "@/modules/travel/road-distance";
import { useRoadDistance } from "@/modules/travel/use-road-distance";
import { AddressAutocomplete } from "@/components/ui/address-autocomplete";
import { CustomSelect } from "@/components/ui/custom-select";
import { ContactBookingActions } from "@/modules/support/contact-booking-actions";
import { RequestReceipt } from "@/modules/support/request-receipt";
import { formatTripSummary } from "@/modules/support/trip-summary";
import { createSubmissionKey } from "@/modules/support/submission-key";
import {
  transferLegPrice,
  transferTerms,
} from "@/modules/travel/transfer-pricing";
import { useRouter } from "next/navigation";
import { requestSearchHref } from "@/modules/travel/service-routes";
import { bookingFormCopy } from "./booking-form-copy";
import { DialogField } from "./dialog-field";
import { inquiryCopy } from "@/modules/support/inquiry-copy";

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
  const { locale, transferRoutes, fares } = useSiteData();
  const t = useT();
  const router = useRouter();
  const copy = bookingFormCopy[locale];
  const [formError, setFormError] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (formError) errorRef.current?.focus();
  }, [formError]);
  const isPublic = submitBooking === submitPublicBooking;
  const publicSubmitLabel =
    product.type === "transfer"
      ? t.booking.submitTransfer
      : product.type === "tour"
        ? t.booking.submitTour
        : t.booking.submitPublic;
  const roundTrip =
    product.type === "transfer" &&
    (initialValues.returnPrice != null ||
      Boolean(initialValues.roundTrip) ||
      Boolean(initialValues.returnDate));

  const [submissionKey] = useState(createSubmissionKey);
  const [date, setDate] = useState(initialValues.date || "");
  const [returnDate, setReturnDate] = useState(initialValues.returnDate || "");
  const [pickupTime, setPickupTime] = useState(
    initialValues.departureTime ?? "",
  );
  const [inboundTime, setInboundTime] = useState(
    initialValues.returnTime ?? "",
  );
  const [roomId, setRoomId] = useState(initialValues.roomId || "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [guests, setGuests] = useState(String(initialValues.guests ?? 2));
  const [pickupAddress, setPickupAddress] = useState("");
  const [dropoffAddress, setDropoffAddress] = useState("");
  const [pickupPoint, setPickupPoint] = useState<Coordinates>();
  const [dropoffPoint, setDropoffPoint] = useState<Coordinates>();
  const distance = useRoadDistance(pickupPoint, dropoffPoint);
  const [bags, setBags] = useState("0");
  const [flightNumber, setFlightNumber] = useState(
    initialValues.flightNumber ?? "",
  );
  const [notes, setNotes] = useState(initialValues.notes ?? "");
  const [requestedTour, setRequestedTour] = useState("");
  const serviceTitle =
    initialValues.unpricedTour && requestedTour.trim()
      ? requestedTour.trim()
      : product.title;
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const [submittedSummary, setSubmittedSummary] = useState("");
  const [details, setDetails] = useState<{
    rooms: {
      id: string;
      title: string;
      price: number | null;
      capacity: number;
      available?: boolean;
    }[];
    departures: TourDeparture[];
    tourScheduled?: boolean;
    basePrice?: number | null;
    maxGuests?: number;
  }>({ rooms: [], departures: [] });
  const [loading, setLoading] = useState(initialValues.maxGuests == null);
  const [detailError, setDetailError] = useState("");
  const [detailsRevision, setDetailsRevision] = useState(0);

  const rooms = details.rooms.filter(
    (item) => item.available !== false && (isPublic || item.price != null),
  );
  const soldOut = details.rooms.length > 0 && !rooms.length;
  const stayQuery =
    product.type === "hotel" && date && returnDate && returnDate > date
      ? "?" + new URLSearchParams({ date, returnDate })
      : "";
  const room = rooms.find((item) => item.id === roomId);
  const departure = details.departures.find((item) => item.date === date);
  const dateFormatter = new Intl.DateTimeFormat(intlLocaleFor(locale), {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const scheduled = Boolean(details.tourScheduled);
  const maxGuests =
    initialValues.maxGuests ??
    room?.capacity ??
    details.maxGuests ??
    Math.min(departure?.remaining_seats ?? 100, 100);

  const route = product.id.startsWith("transfer-")
    ? product.id.split("-")[1]
    : "";
  const direction = route
    ? transferRoutes.find((item) => item.code === route)
    : undefined;
  const routeCategory = direction?.category ?? initialValues.routeCategory;
  const reverse = direction
    ? direction.dropoff + "_" + direction.pickup
    : initialValues.pickupCode && initialValues.dropoffCode
      ? initialValues.dropoffCode + "_" + initialValues.pickupCode
      : "";
  const returnBasePrice =
    initialValues.returnPrice ??
    (roundTrip && reverse
      ? fares.find(
          (fare) =>
            fare.route === reverse && fare.vehicle === product.id.split("-")[2],
        )?.price
      : undefined);
  const missingReturnFare = roundTrip && returnBasePrice == null;
  const isInquiry =
    isPublic &&
    (product.price == null ||
      missingReturnFare ||
      Boolean(initialValues.unpricedTransfer) ||
      Boolean(initialValues.unpricedTour));
  const reverseCategory = direction
    ? (transferRoutes.find((item) => item.code === reverse)?.category ??
      routeCategory)
    : routeCategory;
  const outbound =
    product.type === "transfer" && product.price != null
      ? transferLegPrice(route, product.price, pickupTime, routeCategory)
      : null;
  const inbound =
    roundTrip && returnBasePrice != null
      ? transferLegPrice(reverse, returnBasePrice, inboundTime, reverseCategory)
      : null;
  const basePrice =
    details.basePrice === undefined ? product.price : details.basePrice;
  const referencePrice =
    product.type === "transfer" && outbound
      ? missingReturnFare
        ? null
        : outbound.total + (inbound?.total ?? 0)
      : room
        ? room.price
        : (departure?.price_override ?? basePrice);

  const totalNightFee = outbound
    ? outbound.nightSurcharge + (inbound ? inbound.nightSurcharge : 0)
    : null;
  const routeLabel =
    initialValues.pickup && initialValues.dropoff
      ? `${initialValues.pickup} → ${initialValues.dropoff}`
      : direction
        ? `${t.destinations[direction.pickup] ?? direction.pickup} → ${t.destinations[direction.dropoff] ?? direction.dropoff}`
        : product.location;

  const productKind = (
    product.type === "transfer" ||
    product.type === "tour" ||
    product.type === "hotel" ||
    product.type === "combo"
      ? product.type
      : "tour"
  ) as "transfer" | "tour" | "hotel" | "combo";

  const buildSummary = (requestId?: string) =>
    formatTripSummary(
      {
        kind: productKind,
        requestId,
        serviceTitle: room
          ? [serviceTitle, room.title].join(" · ")
          : serviceTitle,
        routeLabel: product.type === "transfer" ? routeLabel : undefined,
        vehicleLabel: initialValues.vehicleLabel,
        roundTrip,
        date,
        departureTime: product.type === "transfer" ? pickupTime : undefined,
        returnDate:
          roundTrip || product.type === "hotel" ? returnDate : undefined,
        returnTime: roundTrip ? inboundTime : undefined,
        pickupAddress:
          product.type === "transfer" ? pickupAddress.trim() : undefined,
        dropoffAddress:
          product.type === "transfer" ? dropoffAddress.trim() : undefined,
        flightNumber:
          product.type === "transfer" ? flightNumber.trim() : undefined,
        distanceKm: distance.km,
        guests,
        bags: product.type === "transfer" ? bags : undefined,
        referencePrice,
        nightSurcharge: totalNightFee,
        customerName: name.trim(),
        phone: phone.trim(),
        notes: notes.trim(),
      },
      t,
      locale,
    );

  useEffect(() => {
    if (initialValues.maxGuests != null) return;
    const controller = new AbortController();
    setDetailError("");
    setLoading(true);
    void fetch("/api/products/" + encodeURIComponent(product.id) + stayQuery, {
      signal: controller.signal,
    })
      .then(async (result) => {
        const body = await result.json();
        if (!result.ok) throw Error(body.error);
        if (!controller.signal.aborted) {
          setDetails(body);
          setRoomId((current) =>
            body.rooms?.some(
              (room: { id: string; available?: boolean }) =>
                room.id === current && room.available !== false,
            )
              ? current
              : "",
          );
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setDetailError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [product.id, initialValues.maxGuests, stayQuery, detailsRevision]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (
      busy ||
      loading ||
      distance.pending ||
      detailError ||
      soldOut ||
      (scheduled && !departure)
    )
      return;
    setBusy(true);
    setFormError("");
    onError("");
    try {
      const values = Object.fromEntries(
        [...new FormData(event.currentTarget)].filter(
          ([, value]) => value !== "",
        ),
      );
      let result: { id: string; message: string };
      if (isInquiry) {
        const pickup =
          initialValues.pickup ||
          (direction
            ? (t.destinations[direction.pickup] ?? direction.pickup)
            : "") ||
          pickupAddress.trim();
        const dropoff =
          initialValues.dropoff ||
          (direction
            ? (t.destinations[direction.dropoff] ?? direction.dropoff)
            : "") ||
          dropoffAddress.trim();
        const response = await fetch("/api/inquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            submissionKey,
            type: product.type === "tour" ? "tour" : "transfer",
            productId: initialValues.unpricedTour ? undefined : product.id,
            q: serviceTitle,
            pickup,
            dropoff,
            pickupAddress: pickupAddress.trim(),
            dropoffAddress: dropoffAddress.trim(),
            distanceKm: distance.km ?? undefined,
            vehicle: initialValues.vehicleLabel || initialValues.vehicle || "",
            flightNumber: flightNumber.trim() || undefined,
            bags: product.type === "transfer" ? Number(bags || 0) : undefined,
            date: String(values.date || date),
            departureTime: pickupTime || undefined,
            returnDate: roundTrip
              ? String(values.returnDate || returnDate)
              : undefined,
            returnTime: roundTrip ? inboundTime || undefined : undefined,
            guests: Number(values.guests || guests || 1),
            name: String(values.name || name),
            phone: String(values.phone || phone),
            notes: String(values.notes || notes || ""),
          }),
        });
        const body = await response.json();
        if (!response.ok) throw Error(body.error);
        result = {
          id: body.id,
          message:
            product.type === "transfer"
              ? t.booking.transferSubmitted
              : t.booking.tourSubmitted,
        };
      } else {
        result = await submitBooking({
          ...values,
          productId: product.id,
          ...(isPublic ? { submissionKey } : {}),
        });
      }
      setSubmittedSummary(buildSummary(result.id));
      setSuccess(result.id);
    } catch (e) {
      setFormError((e as Error).message);
      if (product.type === "tour")
        setDetailsRevision((previous) => previous + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="mb-5 rounded-2xl border border-border-subtle bg-surface-muted p-4">
        <h3 className="text-lg font-bold leading-snug mb-2">{product.title}</h3>
        <p className="text-primary font-bold mb-3">
          {referencePrice == null ? (
            t.common.requestQuote
          ) : (
            <>
              {t.booking.refPrice} {formatMoney(referencePrice, locale)} /{" "}
              {roundTrip
                ? t.booking.unitRoundTrip
                : product.type === "hotel"
                  ? t.booking.unitHotel
                  : product.type === "transfer"
                    ? t.booking.unitTransfer
                    : t.booking.unitDefault}
            </>
          )}
        </p>

        {product.type === "transfer" && (
          <div
            className="mb-3 space-y-1.5 rounded-xl border border-border-subtle bg-surface-muted p-3 text-body-sm"
            aria-live="polite"
          >
            {outbound ? (
              <p className="font-medium text-on-surface">
                {t.transfers.baseFare}{" "}
                {formatMoney(
                  outbound.basePrice + (inbound ? inbound.basePrice : 0),
                  locale,
                )}{" "}
                · {t.transfers.nightFee}{" "}
                {formatMoney(
                  outbound.nightSurcharge +
                    (inbound ? inbound.nightSurcharge : 0),
                  locale,
                )}
              </p>
            ) : (
              <p className="font-medium text-on-surface">
                {t.booking.unpricedTransferHint}
              </p>
            )}
            <p className="text-xs text-on-surface-variant">
              {transferTerms(route, t.transfers, routeCategory)}
            </p>
            <p className="text-xs text-on-surface-variant">
              <strong>{t.transfers.nightSurchargeTitle}:</strong>{" "}
              {t.transfers.nightSurchargeRule}
            </p>
          </div>
        )}
      </div>
      {loading && (
        <p role="status" className="mb-4 text-sm text-on-surface-variant">
          {copy.loading}
        </p>
      )}
      {detailError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-error/20 bg-error/5 p-3 text-sm text-error"
        >
          <p>{detailError}</p>
          <button
            type="button"
            className="mt-2 min-h-11 underline font-semibold"
            onClick={() => setDetailsRevision((value) => value + 1)}
          >
            {t.common.retry}
          </button>
        </div>
      )}
      {success ? (
        <div
          role="status"
          className="bg-secondary/10 rounded-xl p-4 whitespace-pre-line"
        >
          {isPublic ? (
            <RequestReceipt
              id={success}
              kind={productKind}
              summary={submittedSummary}
              message={
                product.type === "transfer"
                  ? t.booking.transferSubmitted
                  : product.type === "tour"
                    ? t.booking.tourSubmitted
                    : undefined
              }
            />
          ) : (
            <p>
              {t.booking.requestCode} {success}
            </p>
          )}
        </div>
      ) : (
        <form
          className="booking-form space-y-6"
          onSubmit={handleSubmit}
          aria-busy={busy}
        >
          <p className="text-xs text-on-surface-variant">{copy.required}</p>
          <fieldset
            disabled={busy}
            className="min-w-0 space-y-4 border-b border-border-subtle pb-6"
          >
            <legend className="mb-4 text-base font-bold">{copy.trip}</legend>
            {initialValues.unpricedTour && (
              <DialogField
                name="requestedTour"
                label={inquiryCopy[locale].destination}
                value={requestedTour}
                onChange={(event) => setRequestedTour(event.target.value)}
                maxLength={300}
              />
            )}
            {product.type === "hotel" && !!rooms.length && (
              <div className="block">
                <span className="mb-1 block text-body-sm">
                  {t.booking.roomType}
                </span>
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
                      router.push(
                        requestSearchHref("hotel", {
                          productId: product.id,
                          q: `${product.title} · ${selected.title}`.slice(
                            0,
                            300,
                          ),
                          date,
                          returnDate,
                          guests: String(guests),
                        }),
                      );
                    } else setRoomId(id);
                  }}
                  placeholder={t.booking.selectRoom}
                  buttonClassName="w-full min-h-12 rounded-xl border border-border-default bg-surface p-3 text-base text-on-surface"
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
            {soldOut && !loading && (
              <p role="alert">{t.booking.roomsUnavailable}</p>
            )}
            {scheduled && !details.departures.length && (
              <p className="text-error text-body-sm" role="status">
                {t.errors.tourNoOpenDates}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              {scheduled ? (
                <div className="min-w-0 text-body-sm">
                  <span className="mb-1 block">{t.booking.useDate}</span>
                  <CustomSelect
                    ariaLabel={t.booking.useDate}
                    buttonClassName="min-h-12 rounded-xl border border-border-default bg-surface p-3 text-base"
                    name="date"
                    value={departure?.date ?? ""}
                    onChange={setDate}
                    required
                    disabled={!details.departures.length}
                    placeholder={t.booking.selectDeparture}
                    options={details.departures.map((item) => ({
                      value: item.date,
                      label:
                        dateFormatter.format(new Date(item.date)) +
                        (item.remaining_seats !== null
                          ? ` · ${t.booking.tourSeatsLeft.replace("{count}", String(item.remaining_seats))}`
                          : ""),
                    }))}
                  />
                </div>
              ) : (
                <DialogField
                  label={
                    product.type === "hotel"
                      ? t.booking.checkIn
                      : t.booking.useDate
                  }
                  value={date}
                  onChange={(e) => {
                    const next = e.target.value;
                    setDate(next);
                    if (
                      next &&
                      returnDate &&
                      product.type === "hotel" &&
                      returnDate <= next
                    )
                      setReturnDate(nextDate(next));
                    else if (
                      next &&
                      returnDate &&
                      roundTrip &&
                      returnDate < next
                    )
                      setReturnDate(next);
                  }}
                  name="date"
                  type="date"
                  required
                  min={vietnamToday()}
                />
              )}
              {product.type === "hotel" && (
                <DialogField
                  label={t.booking.checkOut}
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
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
                  value={pickupTime}
                  onChange={(event) => setPickupTime(event.target.value)}
                  type="time"
                  required
                />
              )}
              <div className={product.type === "hotel" ? "col-span-2" : ""}>
                <DialogField
                  label={t.booking.guests}
                  name="guests"
                  type="number"
                  value={guests}
                  onChange={(event) => setGuests(event.target.value)}
                  required
                  min="1"
                  max={maxGuests}
                />
              </div>
            </div>
            {roundTrip && (
              <div className="grid grid-cols-2 gap-3">
                <DialogField
                  label={t.booking.returnDate}
                  type="date"
                  name="returnDate"
                  min={date || vietnamToday()}
                  value={returnDate}
                  onChange={(event) => setReturnDate(event.target.value)}
                  required
                />
                <DialogField
                  label={t.booking.returnTime}
                  type="time"
                  name="returnTime"
                  value={inboundTime}
                  onChange={(event) => setInboundTime(event.target.value)}
                  required
                />
              </div>
            )}
            {product.type === "transfer" && (
              <>
                <AddressAutocomplete
                  name="pickupAddress"
                  label={t.transfers.pickupAddress}
                  placeholder={t.transfers.pickupAddressPlaceholder}
                  value={pickupAddress}
                  onValueChange={(value, point) => {
                    setPickupAddress(value);
                    setPickupPoint(point);
                  }}
                  maxLength={300}
                  required
                />
                <AddressAutocomplete
                  name="dropoffAddress"
                  label={t.transfers.dropoffAddress}
                  placeholder={t.transfers.dropoffAddressPlaceholder}
                  value={dropoffAddress}
                  onValueChange={(value, point) => {
                    setDropoffAddress(value);
                    setDropoffPoint(point);
                  }}
                  maxLength={300}
                  required
                />
                <p
                  role="status"
                  className="text-body-sm text-on-surface-variant"
                >
                  {t.transfers.distanceLabel} ·{" "}
                  {distance.pending
                    ? "…"
                    : distance.km == null
                      ? t.transfers.distanceUnavailable
                      : `${distance.km.toLocaleString(intlLocaleFor(locale))} km`}
                </p>
                <a
                  className="text-xs underline text-on-surface-variant"
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                >
                  © OpenStreetMap
                </a>
                {distance.km != null && (
                  <input type="hidden" name="distanceKm" value={distance.km} />
                )}
                <DialogField
                  name="bags"
                  label={t.transfers.bags}
                  type="number"
                  min={0}
                  max={100}
                  value={bags}
                  onChange={(event) => setBags(event.target.value)}
                  required
                />
                <DialogField
                  label={t.booking.flightNumber}
                  name="flightNumber"
                  maxLength={30}
                  pattern="[A-Za-z0-9 \-]*"
                  value={flightNumber}
                  onChange={(event) => setFlightNumber(event.target.value)}
                />
              </>
            )}
          </fieldset>
          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-4 sm:grid-cols-2"
          >
            <legend className="mb-4 text-base font-bold">
              {t.support.contactInfoLegend}
            </legend>
            <DialogField
              label={t.booking.fullName}
              name="name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={2}
            />
            <DialogField
              label={t.booking.phone}
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) =>
                setPhone(normalizePhoneInput(event.target.value))
              }
              inputMode="tel"
              maxLength={30}
              required
              pattern="(0|\+84)[0-9]{9,10}"
            />
          </fieldset>
          <label className="block text-sm font-medium">
            {t.booking.notes}{" "}
            <span className="font-normal text-on-surface-variant">
              · {copy.optional}
            </span>
            <textarea
              name="notes"
              aria-label={t.booking.notes}
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={2000}
              className="mt-2 block w-full min-w-0 rounded-xl border border-border-default bg-surface p-3 text-base font-normal focus:border-primary"
            />
          </label>
          <p className="text-body-sm text-on-surface-variant">
            {isPublic ? t.booking.publicHint : t.booking.adminHint}
          </p>
          {formError && (
            <p
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              className="rounded-xl border border-error/20 bg-error/5 p-3 text-sm text-error"
            >
              {formError}
            </p>
          )}
          <div className="sticky bottom-0 z-10 border-t border-border-subtle bg-surface py-3">
            <button
              disabled={
                busy ||
                distance.pending ||
                loading ||
                Boolean(detailError) ||
                soldOut ||
                (scheduled && !departure)
              }
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-base font-bold text-on-primary transition-colors hover:bg-brand-deep disabled:cursor-wait disabled:opacity-50"
            >
              {busy
                ? t.booking.submitting
                : isPublic
                  ? publicSubmitLabel
                  : t.booking.submitAdmin}
            </button>
          </div>
          {isPublic && (
            <div className="border-t border-border-subtle pt-3">
              <ContactBookingActions summary={buildSummary()} compact />
            </div>
          )}
        </form>
      )}
    </>
  );
}
