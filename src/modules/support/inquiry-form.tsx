"use client";
import { useRef, useState, type FormEvent } from "react";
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
  const [draft, setDraft] = useState<Record<string, string>>(d);
  const [pickup, setPickup] = useState(d.pickupAddress || d.pickup || "");
  const [dropoff, setDropoff] = useState(d.dropoffAddress || d.dropoff || "");
  const [pickupPoint, setPickupPoint] = useState<Coordinates>();
  const [dropoffPoint, setDropoffPoint] = useState<Coordinates>();
  const distance = useRoadDistance(pickupPoint, dropoffPoint);
  const vehicles = t.transfers.vehicles;
  const vehicle = Object.entries(vehicles).find(
    ([code, item]) => code === draft.vehicle || item.label === draft.vehicle,
  );
  const summary =
    kind === "tour" || transfer
      ? formatTripSummary(
          {
            kind,
            requestId: receipt || undefined,
            serviceTitle: transfer
              ? t.booking.transferTitle
              : draft.q || t.tours.customTourRequest,
            date,
            guests: draft.guests || 2,
            customerName: draft.name,
            phone: draft.phone,
            notes: draft.notes,
            roundTrip,
            pickupAddress: transfer ? pickup : undefined,
            dropoffAddress: transfer ? dropoff : undefined,
            departureTime: transfer ? draft.departureTime : undefined,
            returnDate: transfer && roundTrip ? draft.returnDate : undefined,
            returnTime: transfer && roundTrip ? draft.returnTime : undefined,
            distanceKm: transfer ? distance.km : null,
            vehicleLabel: transfer ? vehicle?.[1].label : undefined,
            bags: transfer ? draft.bags : undefined,
            flightNumber: transfer ? draft.flightNumber : undefined,
          },
          t,
          locale,
        )
      : undefined;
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
    } finally {
      setBusy(false);
    }
  }
  if (receipt)
    return <RequestReceipt id={receipt} kind={kind} summary={summary} />;
  return (
    <form
      onSubmit={submit}
      onChange={
        kind === "tour" || transfer
          ? (event) => {
              const target = event.target;
              if (
                target instanceof HTMLInputElement ||
                target instanceof HTMLTextAreaElement ||
                target instanceof HTMLSelectElement
              ) {
                setDraft((previous) => ({
                  ...previous,
                  [target.name]: target.value,
                }));
              }
            }
          : undefined
      }
      aria-busy={busy}
      className="public-form public-form-card max-w-3xl mx-auto space-y-5"
    >
      <fieldset className="public-form-fields">
        <legend className="public-fieldset-title">
          {
            t.serviceSearch.titles[
              kind as "hotel" | "transfer" | "tour" | "combo"
            ]
          }
        </legend>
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
          onChange={(e) => setDate(e.target.value)}
          min={vietnamToday()}
          required
        />
        {kind === "hotel" && (
          <DialogField
            label={t.booking.checkOut}
            type="date"
            name="returnDate"
            min={date ? nextDate(date) : vietnamToday()}
            defaultValue={d.returnDate}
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
            <span>
              <input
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
              defaultValue={d.returnDate}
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
      <fieldset className="public-form-fields">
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
          pattern="(0|\+84)[0-9]{9,10}"
          required
        />
        <label className="public-field sm:col-span-2">
          {t.booking.notes}
          <textarea
            name="notes"
            defaultValue={d.notes}
            className="public-control"
            rows={3}
            maxLength={2000}
          />
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      <button
        disabled={busy || distance.pending}
        className="public-primary-button w-full sm:w-auto"
      >
        {busy ? t.support.submitting : c.submit}
      </button>
      {summary && <ContactBookingActions summary={summary} compact />}
    </form>
  );
}
