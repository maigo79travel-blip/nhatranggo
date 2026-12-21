"use client";
import { PartyFields, partyText } from "@/modules/travel/party";
import { Counter, TourDate, useRequestLabels } from "./request-controls";
import { Icon } from "@/components/ui/icon";
import { isPublicImageUrl } from "@/lib/content-attributes";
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
  transferForm,
  initialValues = {},
  submitBooking = submitPublicBooking,
}: {
  product: Product;
  transferForm?: {
    reset: () => void;
    pickupAddress?: string;
    dropoffAddress?: string;
    tripType: React.ReactNode;
    pickupSelect: React.ReactNode;
    dropoffSelect: React.ReactNode;
    vehicles: (count: number, bags: number) => React.ReactNode;
    maxPassengers: number;
    recommend: (count: number) => void;
    swap: () => void;
  };
  initialValues?: BookingDraft;
  onError?: (msg: string) => void;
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
  const labels = useRequestLabels();
  const submittedMessage =
    product.type === "transfer"
      ? t.booking.transferSubmitted
      : product.type === "combo"
        ? labels.comboSubmitted
        : product.type === "tour"
          ? t.booking.tourSubmitted
          : undefined;
  const publicSubmitLabel =
    product.type === "transfer"
      ? t.booking.submitTransfer
      : product.type === "tour"
        ? t.booking.submitTour
        : product.type === "combo"
          ? labels.submitCombo
          : t.booking.submitPublic;
  const roundTrip =
    product.type === "transfer" &&
    (transferForm
      ? Boolean(initialValues.roundTrip)
      : initialValues.returnPrice != null ||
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
  const [pickupAddress, setPickupAddress] = useState(
    transferForm?.pickupAddress || "",
  );
  const [dropoffAddress, setDropoffAddress] = useState(
    transferForm?.dropoffAddress || "",
  );
  const [pickupPoint, setPickupPoint] = useState<Coordinates>();
  const [dropoffPoint, setDropoffPoint] = useState<Coordinates>();
  const distance = useRoadDistance(pickupPoint, dropoffPoint);
  const [bags, setBags] = useState("0");
  const [enteredFlight, setFlightNumber] = useState(
    initialValues.flightNumber ?? "",
  );
  const fromAirport = !!transferForm && initialValues.pickupCode === "CXR";
  const toAirport = !!transferForm && initialValues.dropoffCode === "CXR";
  const showFlight = !transferForm || fromAirport || toAirport;
  const flightNumber = showFlight ? enteredFlight : "";
  const pickupDetail =
    pickupAddress.trim() || (fromAirport ? initialValues.pickup : "") || "";
  const dropoffDetail =
    dropoffAddress.trim() || (toAirport ? initialValues.dropoff : "") || "";
  const [notes, setNotes] = useState(initialValues.notes ?? "");
  const [requestedTour, setRequestedTour] = useState("");
  const tripForm =
    isPublic && (product.type === "tour" || product.type === "combo");
  const [children, setChildren] = useState("0");
  const [hotel, setHotel] = useState("");
  const [hotelPickup, setHotelPickup] = useState(true);
  const [zalo, setZalo] = useState(true);
  const l = partyText[locale];
  const [party, setParty] = useState(initialValues);
  const isStay = isPublic && product.type === "hotel";
  const [airport, setAirport] = useState(""),
    [preferred, setPreferred] = useState(""),
    [needRide, setNeedRide] = useState(false);
  const roomCount = party.roomCount ?? 1;
  const stayNotes = isStay
    ? [
        roomCount + " " + l.roomUnit,
        party.childAges ? l.age + ": " + party.childAges : "",
        needRide ? l.pickup : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";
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
      remaining?: number | null;
    }[];
    departures: TourDeparture[];
    childPrice?: number | null;
    tourScheduled?: boolean;
    includesFlight?: boolean;
    includesStay?: boolean;
    basePrice?: number | null;
    maxGuests?: number;
  }>({ rooms: [], departures: [] });
  const [loading, setLoading] = useState(initialValues.maxGuests == null);
  const [detailError, setDetailError] = useState("");
  const [detailsRevision, setDetailsRevision] = useState(0);

  const tripNotes = tripForm
    ? [
        product.type === "combo"
          ? [
              airport.trim() && l.airport + ": " + airport.trim(),
              details.includesStay && roomCount + " " + l.roomUnit,
              preferred.trim() && l.roomType + ": " + preferred.trim(),
            ]
              .filter(Boolean)
              .join("\n")
          : "",
        labels.reply + ": " + (zalo ? "Zalo" : labels.phone),
        hotelPickup
          ? [labels.hotel, hotel.trim()].filter(Boolean).join(": ")
          : labels.meet,
        Number(children) > 0
          ? labels.children +
            ": " +
            children +
            (details.childPrice != null
              ? " × " + formatMoney(details.childPrice, locale)
              : "")
          : "",
      ]
        .filter(Boolean)
        .join("\n")
    : "";
  const fullNotes = [tripNotes, stayNotes, notes.trim()]
    .filter(Boolean)
    .join("\n");
  const rooms = details.rooms.filter(
    (item) => item.available !== false && (isPublic || item.price != null),
  );
  const soldOut = details.rooms.length > 0 && !rooms.length;
  const stayQuery =
    product.type === "hotel" && date && returnDate && returnDate > date
      ? "?" + new URLSearchParams({ date, returnDate })
      : "";
  const room = rooms.find((item) => item.id === roomId);
  const insufficient =
    isStay &&
    ((!room && roomCount > 1 && !details.rooms.length && !loading) ||
      (!!room &&
        ((room.remaining ?? Infinity) < roomCount ||
          room.capacity * roomCount < Number(guests))));
  const overLimit =
    transferForm && Number(guests) > (initialValues.maxGuests ?? 100);
  const departure = details.departures.find((item) => item.date === date);
  const dateFormatter = new Intl.DateTimeFormat(intlLocaleFor(locale), {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const scheduled = Boolean(details.tourScheduled);
  const maxGuests =
    initialValues.maxGuests ??
    (room ? room.capacity * roomCount : undefined) ??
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
        routeLabel:
          product.type === "transfer" && !transferForm ? routeLabel : undefined,
        vehicleLabel: transferForm ? undefined : initialValues.vehicleLabel,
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
        notes: fullNotes,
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
      overLimit ||
      insufficient ||
      (scheduled && !departure)
    )
      return;
    if (
      roundTrip &&
      returnDate + "T" + inboundTime <= date + "T" + pickupTime
    ) {
      setFormError(t.transfers.returnAfterDepartureError);
      return;
    }
    setBusy(true);
    setFormError("");
    onError?.("");
    try {
      const values = Object.fromEntries(
        [...new FormData(event.currentTarget)].filter(
          ([, value]) => value !== "",
        ),
      );
      if (transferForm) {
        values.pickupAddress = pickupDetail;
        values.dropoffAddress = dropoffDetail;
      }
      delete values.tripType;
      delete values.reply;
      delete values.meeting;
      delete values.childAges;
      if (!roomId) delete values.roomCount;
      let result: { id: string };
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
            type: product.type,
            productId: initialValues.unpricedTour ? undefined : product.id,
            q: serviceTitle,
            pickup,
            dropoff,
            pickupAddress: pickupDetail,
            dropoffAddress: dropoffDetail,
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
            notes: fullNotes,
          }),
        });
        const body = await response.json();
        if (!response.ok) throw Error(body.error);
        result = { id: body.id };
      } else {
        result = await submitBooking({
          ...values,
          ...(tripForm || isStay ? { notes: fullNotes } : {}),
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

  const contact = (
    <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
      <legend className="mb-4 flex items-center gap-2 text-xl font-extrabold">
        <Icon name="group" className="text-primary" />
        {t.support.contactInfoLegend}
      </legend>
      <DialogField
        label={t.booking.fullName}
        name="name"
        maxLength={120}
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
        onChange={(event) => setPhone(normalizePhoneInput(event.target.value))}
        inputMode="tel"
        maxLength={30}
        required
        pattern="(0|\+84)[0-9]{9,10}"
      />
    </fieldset>
  );
  const noteLabel = transferForm ? t.support.notes : t.booking.notes;
  const noteField = (
    <label className="block text-sm font-medium">
      {noteLabel}{" "}
      <span className="font-normal text-on-surface-variant">
        · {copy.optional}
      </span>
      <textarea
        name="notes"
        aria-label={noteLabel}
        rows={2}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        maxLength={
          tripForm || isStay
            ? Math.max(0, 1999 - tripNotes.length - stayNotes.length)
            : 2000
        }
        className="mt-2 block w-full min-w-0 rounded-xl border border-border-default bg-surface p-3 text-base font-normal focus:border-primary"
      />
    </label>
  );
  const actions = (
    <>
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
      <div
        className={
          tripForm || transferForm
            ? "py-2"
            : "sticky bottom-0 z-10 border-t border-border-subtle bg-surface py-3"
        }
      >
        <button
          disabled={
            busy ||
            distance.pending ||
            loading ||
            Boolean(detailError) ||
            soldOut ||
            overLimit ||
            insufficient ||
            (scheduled && !departure)
          }
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-lg font-bold text-on-primary transition-colors hover:bg-brand-deep disabled:cursor-wait disabled:opacity-50"
        >
          {(tripForm || transferForm) && <Icon name="arrow_forward" />}
          {busy
            ? t.booking.submitting
            : isPublic
              ? publicSubmitLabel
              : t.booking.submitAdmin}
        </button>
      </div>
    </>
  );
  const transferDetails = transferForm ? (
    <div className="space-y-2 text-sm text-on-surface-variant">
      {outbound && referencePrice != null && Number(totalNightFee) > 0 && (
        <div className="space-y-1">
          <p className="flex flex-wrap justify-between gap-x-3">
            {t.transfers.baseFare}
            <span>
              {formatMoney(
                outbound.basePrice + (inbound?.basePrice ?? 0),
                locale,
              )}
            </span>
          </p>
          <p className="flex flex-wrap justify-between gap-x-3">
            {t.transfers.nightSurchargeTitle}
            <span>+{formatMoney(totalNightFee ?? 0, locale)}</span>
          </p>
        </div>
      )}
      <p className="leading-relaxed">
        {referencePrice == null
          ? t.booking.unpricedTransferHint
          : transferTerms(
              route,
              totalNightFee ? { ...t.transfers, nightTerms: "" } : t.transfers,
              routeCategory,
            )}
      </p>
    </div>
  ) : (
    <>
      {product.type === "transfer" && (
        <div
          className="mb-3 space-y-1.5 rounded-xl border border-border-subtle bg-surface-muted p-3 text-body-sm"
          aria-live="polite"
        >
          {outbound && !missingReturnFare ? (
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
    </>
  );
  const addressField = (pickup: boolean) => {
    const airport = pickup ? fromAirport : toAirport;
    const label = pickup
      ? t.transfers.pickupAddress
      : t.transfers.dropoffAddress;
    return (
      <AddressAutocomplete
        compact={!!transferForm}
        name={pickup ? "pickupAddress" : "dropoffAddress"}
        label={airport ? labels.terminal : label}
        placeholder={
          transferForm
            ? airport
              ? labels.terminal
              : labels.address
            : pickup
              ? t.transfers.pickupAddressPlaceholder
              : t.transfers.dropoffAddressPlaceholder
        }
        value={pickup ? pickupAddress : dropoffAddress}
        onValueChange={(value, point) => {
          if (pickup) {
            setPickupAddress(value);
            setPickupPoint(point);
          } else {
            setDropoffAddress(value);
            setDropoffPoint(point);
          }
        }}
        maxLength={300}
        required={!airport}
      />
    );
  };
  const distanceInfo = (
    <>
      <p role="status" className="text-body-sm text-on-surface-variant">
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
    </>
  );
  const flight = (
    <DialogField
      label={t.booking.flightNumber}
      id="transfer-flight"
      placeholder={t.transfers.flightPlaceholder}
      name="flightNumber"
      maxLength={30}
      pattern="[A-Za-z0-9 \-]*"
      value={flightNumber}
      onChange={(event) => setFlightNumber(event.target.value)}
    />
  );
  const returnFields = (
    <>
      {roundTrip && (
        <div className="grid grid-cols-2 gap-3">
          <DialogField
            label={t.booking.returnDate}
            type="date"
            id="transfer-return-date"
            name="returnDate"
            min={date || vietnamToday()}
            value={returnDate}
            onChange={(event) => setReturnDate(event.target.value)}
            required
          />
          <DialogField
            label={t.booking.returnTime}
            type="time"
            id="transfer-return-time"
            name="returnTime"
            value={inboundTime}
            onChange={(event) => setInboundTime(event.target.value)}
            required
          />
        </div>
      )}
    </>
  );
  const card =
    "min-w-0 space-y-4 rounded-[20px] border border-border-subtle bg-surface p-4 shadow-sm sm:p-6";
  const heading = "flex items-center gap-2 text-xl font-extrabold sm:text-2xl";
  const choices = (
    group: "reply" | "meeting",
    options: string[],
    first: boolean,
    set: (v: boolean) => void,
  ) => (
    <div className="flex flex-wrap gap-x-6 gap-y-3">
      {options.map((label, i) => (
        <label
          key={label}
          className="flex cursor-pointer items-center gap-2 text-sm font-medium"
        >
          <input
            name={group}
            className="h-5 w-5 accent-primary"
            type="radio"
            checked={first === (i === 0)}
            onChange={() => set(!i)}
          />
          {label}
        </label>
      ))}
    </div>
  );
  return (
    <>
      {!tripForm && !transferForm && (
        <div className="mb-5 rounded-2xl border border-border-subtle bg-surface-muted p-4">
          <h3 className="text-lg font-bold leading-snug mb-2">
            {product.title}
          </h3>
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
          {transferDetails}
        </div>
      )}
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
            <>
              <RequestReceipt
                id={success}
                kind={productKind}
                summary={submittedSummary}
                message={submittedMessage}
              />
              {transferForm && (
                <button
                  type="button"
                  className="public-primary-button mt-4"
                  onClick={transferForm.reset}
                >
                  {t.common.close}
                </button>
              )}
            </>
          ) : (
            <p>
              {t.booking.requestCode} {success}
            </p>
          )}
        </div>
      ) : (
        <form
          aria-label={transferForm ? t.booking.transferTitle : undefined}
          className={
            tripForm || transferForm ? "booking-form" : "booking-form space-y-6"
          }
          onSubmit={handleSubmit}
          aria-busy={busy}
        >
          {tripForm || transferForm ? (
            <fieldset
              disabled={busy}
              className={
                transferForm
                  ? "grid min-w-0 items-start gap-5 lg:grid-cols-[1.38fr_1fr]"
                  : "grid min-w-0 gap-5 lg:grid-cols-[1.38fr_1fr]"
              }
            >
              <div className={transferForm ? card + " group/trip" : "hidden"}>
                {transferForm && (
                  <>
                    <h2 className={heading}>
                      <Icon name="route" className="text-primary" />
                      {labels.trip}
                    </h2>
                    {transferForm.tripType}
                    <div className="relative grid min-w-0 gap-5 sm:gap-3 sm:pr-14">
                      {[true, false].map((pickup) => (
                        <div
                          key={String(pickup)}
                          className="grid min-w-0 items-center rounded-xl border border-border-default focus-within:border-primary sm:grid-cols-[45%_1fr]"
                        >
                          {pickup
                            ? transferForm.pickupSelect
                            : transferForm.dropoffSelect}
                          <div className="min-w-0 border-t border-border-subtle sm:border-l sm:border-t-0">
                            {addressField(pickup)}
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="absolute right-1 top-1/2 z-[1] grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-border-default bg-surface text-primary shadow-sm hover:bg-surface-tinted sm:right-0 sm:h-11 sm:w-11"
                        aria-label={labels.swap}
                        onClick={() => {
                          transferForm.swap();
                          setPickupAddress(dropoffAddress);
                          setDropoffAddress(pickupAddress);
                          setPickupPoint(dropoffPoint);
                          setDropoffPoint(pickupPoint);
                        }}
                      >
                        <Icon name="sync" />
                      </button>
                    </div>
                    {pickupPoint && dropoffPoint ? (
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        {distanceInfo}
                      </div>
                    ) : (
                      <a
                        className="hidden text-xs text-on-surface-variant underline group-has-[[aria-expanded=true][name$=Address]]/trip:block"
                        href="https://www.openstreetmap.org/copyright"
                        target="_blank"
                        rel="noreferrer"
                      >
                        © OpenStreetMap
                      </a>
                    )}
                    <div
                      className={
                        showFlight
                          ? "grid grid-cols-2 gap-3 sm:grid-cols-3"
                          : "grid grid-cols-2 gap-3"
                      }
                    >
                      <DialogField
                        id="transfer-date"
                        type="date"
                        label={t.transfers.dateLabel}
                        name="date"
                        min={vietnamToday()}
                        value={date}
                        required
                        onChange={(e) => {
                          setDate(e.target.value);
                          if (returnDate && returnDate < e.target.value)
                            setReturnDate(e.target.value);
                        }}
                      />
                      <DialogField
                        type="time"
                        label={t.booking.pickupTime}
                        name="departureTime"
                        value={pickupTime}
                        required
                        onChange={(e) => setPickupTime(e.target.value)}
                      />
                      {showFlight && (
                        <div className="col-span-2 sm:col-span-1">{flight}</div>
                      )}
                    </div>
                    {returnFields}
                    <div className="grid gap-3 border-b border-border-subtle pb-5 sm:grid-cols-2">
                      <Counter
                        label={t.booking.guests}
                        name="guests"
                        value={guests}
                        max={maxGuests}
                        stepMax={transferForm.maxPassengers}
                        onChange={(v) => {
                          setGuests(v);
                          if (Number(v) > maxGuests)
                            transferForm.recommend(Number(v));
                        }}
                      />
                      <Counter
                        label={t.transfers.bags}
                        name="bags"
                        value={bags}
                        min={0}
                        onChange={setBags}
                      />
                    </div>
                  </>
                )}
              </div>
              {transferForm && (
                <div className={card + " lg:col-start-2 lg:row-start-1"}>
                  <h2 className={heading}>
                    <Icon name="directions_car" className="text-primary" />
                    {labels.car}
                  </h2>
                  {transferForm.vehicles(Number(guests), Number(bags))}
                  {transferDetails}
                </div>
              )}
              <div
                className={
                  card +
                  (transferForm
                    ? " lg:col-start-1 lg:row-start-2"
                    : " lg:col-start-1 lg:row-start-1")
                }
              >
                {contact}
                {tripForm && (
                  <>
                    <p className="text-sm font-medium">{labels.reply}</p>
                    {choices("reply", ["Zalo", labels.phone], zalo, setZalo)}
                    <h3
                      className={
                        heading + " border-t border-border-subtle pt-5"
                      }
                    >
                      <Icon name="location_on" className="text-primary" />
                      {labels.pickup}
                    </h3>
                    {choices(
                      "meeting",
                      [labels.hotel, labels.meet],
                      hotelPickup,
                      setHotelPickup,
                    )}
                    {hotelPickup && (
                      <DialogField
                        label={t.transfers.pickupAddress}
                        placeholder={t.transfers.pickupAddressPlaceholder}
                        maxLength={300}
                        value={hotel}
                        onChange={(e) => setHotel(e.target.value)}
                      />
                    )}
                  </>
                )}
                {noteField}
              </div>
              <div
                className={
                  card + (transferForm ? " lg:col-start-2 lg:row-start-2" : "")
                }
              >
                {!transferForm && (
                  <>
                    <h3 className={heading}>{copy.trip}</h3>
                    <div className="flex items-center gap-4">
                      {isPublicImageUrl(product.image) && (
                        <img
                          className="aspect-[1.6] w-1/3 rounded-xl object-cover"
                          src={product.image}
                          alt=""
                        />
                      )}
                      <div>
                        <strong>{product.title}</strong>
                        {referencePrice != null && (
                          <p className="mt-2 text-sm text-on-surface-variant">
                            {formatMoney(referencePrice, locale)}{" "}
                            {t.tours.perGuest}
                          </p>
                        )}
                      </div>
                    </div>
                    {initialValues.unpricedTour && (
                      <DialogField
                        name="requestedTour"
                        label={inquiryCopy[locale].destination}
                        value={requestedTour}
                        onChange={(event) =>
                          setRequestedTour(event.target.value)
                        }
                        maxLength={300}
                      />
                    )}
                    <TourDate
                      date={date}
                      setDate={setDate}
                      scheduled={scheduled}
                      departures={details.departures}
                    />
                    <Counter
                      label={t.booking.guests}
                      name="guests"
                      value={guests}
                      max={maxGuests}
                      onChange={(count) => {
                        setGuests(count);
                        if (Number(count) < roomCount)
                          setParty({
                            ...party,
                            roomCount: Math.max(1, Number(count)),
                          });
                        if (count && Number(count) < Number(children))
                          setChildren(String(Math.max(0, Number(count))));
                      }}
                    />
                    <Counter
                      label={labels.children}
                      value={children}
                      min={0}
                      max={Math.max(0, Number(guests))}
                      onChange={setChildren}
                    />
                    {product.type === "combo" && (
                      <>
                        {details.includesFlight && (
                          <DialogField
                            label={l.airport}
                            maxLength={100}
                            value={airport}
                            onChange={(e) => setAirport(e.target.value)}
                          />
                        )}
                        {details.includesStay && (
                          <>
                            <Counter
                              label={l.roomCount}
                              value={String(roomCount)}
                              max={Number(guests)}
                              onChange={(v) =>
                                setParty({
                                  ...party,
                                  roomCount: Math.min(
                                    Number(guests) || 1,
                                    Math.max(1, Math.trunc(Number(v))),
                                  ),
                                })
                              }
                            />
                            <DialogField
                              label={l.roomType}
                              maxLength={120}
                              value={preferred}
                              onChange={(e) => setPreferred(e.target.value)}
                            />
                          </>
                        )}
                      </>
                    )}
                    {Number(children) > 0 && (
                      <p className="text-sm text-on-surface-variant">
                        {details.childPrice != null
                          ? Number(children) +
                            " × " +
                            formatMoney(details.childPrice, locale)
                          : labels.childNote}
                      </p>
                    )}
                  </>
                )}
                {overLimit && (
                  <p role="alert" className="text-error">
                    {t.booking.maxGuests} {maxGuests} {t.hotels.guestUnit}
                  </p>
                )}
                {transferForm && Number(bags) > 0 && (
                  <p className="text-sm text-on-surface-variant">
                    {locale === "vi"
                      ? "Nếu có nhiều vali lớn, hãy ưu tiên xe rộng hơn. Nhân viên sẽ xác nhận chỗ để hành lý."
                      : t.transfers.bags + " · " + labels.confirmation}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4 font-bold">
                  {labels.estimate}
                  <strong
                    id={transferForm ? "route-price" : undefined}
                    className="text-2xl font-extrabold text-primary"
                    aria-live="polite"
                  >
                    {referencePrice == null || overLimit
                      ? t.common.requestQuote
                      : formatMoney(
                          tripForm
                            ? referencePrice *
                                (Number(guests) - Number(children)) +
                                (details.childPrice ?? referencePrice) *
                                  Number(children)
                            : referencePrice,
                          locale,
                        )}
                  </strong>
                </div>
                {actions}
              </div>
            </fieldset>
          ) : (
            <div className="space-y-6">
              <p className="text-xs text-on-surface-variant">{copy.required}</p>
              <fieldset
                disabled={busy}
                className="min-w-0 space-y-4 border-b border-border-subtle pb-6"
              >
                <legend className="mb-4 text-base font-bold">
                  {copy.trip}
                </legend>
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
                              roomCount: String(roomCount),
                              childAges: party.childAges ?? "",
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
                  {isStay ? (
                    <div className="col-span-2 space-y-3">
                      <PartyFields
                        expanded
                        draft={party}
                        onChange={(v) => {
                          setParty(v);
                          setGuests(String(v.guests));
                        }}
                      />
                      <label className="flex gap-2">
                        <input
                          type="checkbox"
                          checked={needRide}
                          onChange={(e) => setNeedRide(e.target.checked)}
                        />
                        {l.pickup}
                      </label>
                      {insufficient ? (
                        <p role="alert" className="text-error">
                          {l.insufficient} · {t.booking.maxGuests}{" "}
                          {Math.min(roomCount, room?.remaining ?? roomCount) *
                            (room?.capacity ?? 0)}
                        </p>
                      ) : (
                        room &&
                        room.price != null &&
                        date &&
                        returnDate > date && (
                          <p className="font-bold text-primary" role="status">
                            {labels.estimate} · {roomCount} {l.roomUnit} ·{" "}
                            {formatMoney(
                              room.price *
                                roomCount *
                                ((Date.parse(returnDate) - Date.parse(date)) /
                                  86400000),
                              locale,
                            )}
                          </p>
                        )
                      )}
                    </div>
                  ) : (
                    <div
                      className={product.type === "hotel" ? "col-span-2" : ""}
                    >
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
                  )}
                </div>
                {returnFields}
                {product.type === "transfer" && (
                  <>
                    {addressField(true)}
                    {addressField(false)}
                    {distanceInfo}{" "}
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
                    {flight}
                  </>
                )}
              </fieldset>
              {contact}
              {noteField}
              <p className="text-body-sm text-on-surface-variant">
                {isPublic ? t.booking.publicHint : t.booking.adminHint}
              </p>
              {actions}
            </div>
          )}
        </form>
      )}
    </>
  );
}
