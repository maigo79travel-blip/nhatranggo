"use client";
import { partyText } from "@/modules/travel/party-text";
import { bookingDraft } from "@/modules/travel/search";
import { normalizePhoneInput } from "@/modules/support/phone-input";
import { useRef, useState, type FormEvent } from "react";
import { bookingFormCopy } from "@/components/catalog/booking-form-copy";
import { DialogField } from "@/components/catalog/dialog-field";
import { useT, useSiteData } from "@/components/content";
import { nextDate, vietnamToday } from "@/modules/travel/search";
import { RequestReceipt } from "./request-receipt";
import { inquiryCopy } from "./inquiry-copy";
import { ContactBookingActions } from "./contact-booking-actions";
import { formatTripSummary } from "./trip-summary";
import { createSubmissionKey } from "./submission-key";
import { AddressAutocomplete } from "@/components/ui/address-autocomplete";
import type { Coordinates } from "@/modules/travel/road-distance";
import { useRoadDistance } from "@/modules/travel/use-road-distance";

export function InquiryForm({
  defaults: d,
}: {
  defaults: Record<string, string>;
}) {
  const t = useT();
  const { locale } = useSiteData();
  const c = inquiryCopy[locale];
  const copy = bookingFormCopy[locale];
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [returnDate, setReturnDate] = useState(d.returnDate || "");
  const kind =
    d.type === "transfer" || d.type === "tour" || d.type === "combo"
      ? d.type
      : "hotel";
  const transfer = kind === "transfer";
  const [date, setDate] = useState(d.date || "");
  const [roundTrip, setRoundTrip] = useState(
    Boolean(d.returnDate || d.returnTime),
  );
  const [receipt, setReceipt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const key = useRef("");
  const stay = bookingDraft(d);
  const initialNotes =
    kind === "hotel"
      ? [
          stay.roomCount && partyText[locale].roomCount + ": " + stay.roomCount,
          stay.childAges && partyText[locale].age + ": " + stay.childAges,
          d.notes,
        ]
          .filter(Boolean)
          .join("\n")
      : d.notes;
  const [draft, setDraft] = useState<Record<string, string>>({
    ...d,
    notes: initialNotes ?? "",
  });
  const [pickup, setPickup] = useState(d.pickupAddress || d.pickup || "");
  const [dropoff, setDropoff] = useState(d.dropoffAddress || d.dropoff || "");
  const [pickupPoint, setPickupPoint] = useState<Coordinates>();
  const [dropoffPoint, setDropoffPoint] = useState<Coordinates>();
  const distance = useRoadDistance(pickupPoint, dropoffPoint);
  const vehicles = t.transfers.vehicles;
  const vehicle = Object.entries(vehicles).find(
    ([code, item]) => code === draft.vehicle || item.label === draft.vehicle,
  );
  const summary = formatTripSummary(
    {
      kind,
      requestId: receipt || undefined,
      serviceTitle: transfer
        ? t.booking.transferTitle
        : draft.q ||
          (kind === "tour" ? t.tours.customTourRequest : c.destination),
      date,
      guests: draft.guests || 2,
      customerName: draft.name,
      phone: draft.phone,
      notes: draft.notes,
      roundTrip,
      pickupAddress: transfer ? pickup : undefined,
      dropoffAddress: transfer ? dropoff : undefined,
      departureTime: transfer ? draft.departureTime : undefined,
      returnDate:
        kind === "hotel" || (transfer && roundTrip) ? returnDate : undefined,
      returnTime: transfer && roundTrip ? draft.returnTime : undefined,
      distanceKm: transfer ? distance.km : null,
      vehicleLabel: transfer ? vehicle?.[1].label : undefined,
      bags: transfer ? draft.bags : undefined,
      flightNumber: transfer ? draft.flightNumber : undefined,
    },
    t,
    locale,
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || distance.pending) return;
    setBusy(true);
    setError("");
    try {
      key.current ||= createSubmissionKey();
      const fields = Object.fromEntries(
        [...new FormData(event.currentTarget)].filter(([, v]) => v !== ""),
      );
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...fields,
          type: kind,
          productId: d.productId,
          ...(transfer && {
            pickup,
            dropoff,
            pickupAddress: pickup,
            dropoffAddress: dropoff,
            distanceKm: distance.km ?? undefined,
            vehicle: vehicle?.[1].label,
          }),
          submissionKey: key.current,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      setReceipt(result.id);
    } catch (err) {
      setError((err as Error).message);
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }
  if (receipt)
    return <RequestReceipt id={receipt} kind={kind} summary={summary} />;
  return (
    <form
      onSubmit={submit}
      onChange={(event) => {
        const target = event.target;
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement
        ) {
          setDraft((previous) => ({
            ...previous,
            [target.name]:
              target.name === "phone"
                ? normalizePhoneInput(target.value)
                : target.value,
          }));
        }
      }}
      aria-busy={busy}
      className="public-form public-form-card max-w-3xl mx-auto space-y-6"
    >
      <p className="text-xs text-on-surface-variant">{copy.required}</p>
      <fieldset disabled={busy} className="public-form-fields">
        <legend className="public-fieldset-title">{copy.trip}</legend>
        {transfer ? (
          <>
            <AddressAutocomplete
              label={t.transfers.pickupAddress}
              name="pickup"
              value={pickup}
              onValueChange={(value, point) => {
                setPickup(value);
                setPickupPoint(point);
              }}
              placeholder={t.transfers.pickupAddressPlaceholder}
              required
              maxLength={300}
            />
            <AddressAutocomplete
              label={t.transfers.dropoffAddress}
              name="dropoff"
              value={dropoff}
              onValueChange={(value, point) => {
                setDropoff(value);
                setDropoffPoint(point);
              }}
              placeholder={t.transfers.dropoffAddressPlaceholder}
              required
              maxLength={300}
            />
            <label className="public-field">
              {t.transfers.fleetLabel}
              <select
                name="vehicle"
                className="public-control"
                required
                defaultValue={vehicle?.[0] || ""}
              >
                <option value="">{t.transfers.selectVehicle}</option>
                {Object.entries(vehicles).map(([code, item]) => (
                  <option key={code} value={code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <p
              role="status"
              className="self-end text-sm text-on-surface-variant"
            >
              {t.transfers.distanceLabel} ·{" "}
              {distance.pending
                ? "…"
                : distance.km == null
                  ? t.transfers.distanceUnavailable
                  : `${distance.km.toLocaleString(locale)} km`}
            </p>
            <p className="sm:col-span-2 text-sm text-on-surface-variant">
              {t.transfers.nightSurchargeTitle} ·{" "}
              {t.transfers.nightSurchargeRule}
            </p>
          </>
        ) : (
          <div className="sm:col-span-2">
            <DialogField
              label={c.destination}
              name="q"
              defaultValue={d.q}
              required
              maxLength={300}
            />
          </div>
        )}
        <DialogField
          label={kind === "hotel" ? t.booking.checkIn : t.booking.useDate}
          type="date"
          name="date"
          value={date}
          onChange={(e) => {
            const next = e.target.value;
            setDate(next);
            if (next && returnDate && kind === "hotel" && returnDate <= next)
              setReturnDate(nextDate(next));
            else if (next && returnDate && transfer && returnDate < next)
              setReturnDate(next);
          }}
          min={vietnamToday()}
          required
        />
        {kind === "hotel" && (
          <DialogField
            label={t.booking.checkOut}
            type="date"
            name="returnDate"
            min={date ? nextDate(date) : vietnamToday()}
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
            required
          />
        )}
        {transfer && (
          <DialogField
            label={t.booking.pickupTime}
            type="time"
            name="departureTime"
            defaultValue={d.departureTime}
            required
          />
        )}
        {transfer && (
          <label className="public-field sm:col-span-2">
            <span className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-border-default bg-surface-muted px-3 py-2">
              <input
                className="h-5 w-5 shrink-0 accent-primary"
                type="checkbox"
                checked={roundTrip}
                onChange={(e) => setRoundTrip(e.target.checked)}
              />{" "}
              {t.booking.returnTrip}
            </span>
          </label>
        )}
        {transfer && roundTrip && (
          <>
            <DialogField
              label={t.booking.returnDate}
              type="date"
              name="returnDate"
              min={date || vietnamToday()}
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              required
            />
            <DialogField
              label={t.booking.returnTime}
              type="time"
              name="returnTime"
              defaultValue={d.returnTime}
              required
            />
          </>
        )}
        <DialogField
          label={t.booking.guests}
          type="number"
          name="guests"
          defaultValue={d.guests || 2}
          min={1}
          max={100}
          required
        />
        {transfer && (
          <>
            <DialogField
              label={c.bags}
              name="bags"
              type="number"
              min={0}
              max={100}
            />
            <DialogField
              label={t.booking.flightNumber}
              name="flightNumber"
              maxLength={30}
            />
          </>
        )}
      </fieldset>
      <fieldset disabled={busy} className="public-form-fields">
        <legend className="public-fieldset-title">
          {t.support.contactInfoLegend}
        </legend>
        <DialogField
          label={t.booking.fullName}
          name="name"
          autoComplete="name"
          minLength={2}
          maxLength={120}
          required
        />
        <DialogField
          label={t.booking.phone}
          name="phone"
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          maxLength={30}
          value={draft.phone || ""}
          onChange={(event) =>
            setDraft((previous) => ({
              ...previous,
              phone: normalizePhoneInput(event.target.value),
            }))
          }
          pattern="(0|\+84)[0-9]{9,10}"
          required
        />
        <label className="public-field sm:col-span-2">
          {t.booking.notes}{" "}
          <span className="font-normal text-on-surface-variant">
            · {copy.optional}
          </span>
          <textarea
            aria-label={t.booking.notes}
            name="notes"
            defaultValue={initialNotes}
            className="public-control"
            rows={3}
            maxLength={2000}
          />
        </label>
      </fieldset>
      {error && (
        <p
          ref={errorRef}
          tabIndex={-1}
          role="alert"
          className="rounded-xl border border-error/20 bg-error/5 p-3 text-sm text-error"
        >
          {error}
        </p>
      )}
      <div className="sticky bottom-0 z-10 border-t border-border-subtle bg-surface py-3">
        <p className="mb-3 text-sm text-on-surface-variant">
          {t.booking.publicHint}
        </p>
        <button
          disabled={busy || distance.pending}
          className="public-primary-button w-full"
        >
          {busy ? t.support.submitting : c.submit}
        </button>
      </div>
      <ContactBookingActions summary={summary} compact />
    </form>
  );
}
