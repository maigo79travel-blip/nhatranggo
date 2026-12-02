"use client";
import { useRef, useState, type FormEvent } from "react";
import { DialogField } from "@/components/catalog/dialog-field";
import { useT, useSiteData } from "@/components/content";
import { nextDate, vietnamToday } from "@/modules/travel/search";
import { RequestReceipt } from "./request-receipt";
import { inquiryCopy } from "./inquiry-copy";

export function InquiryForm({
  defaults: d,
}: {
  defaults: Record<string, string>;
}) {
  const t = useT();
  const c = inquiryCopy[useSiteData().locale];
  const kind = ["transfer", "tour", "combo"].includes(d.type)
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
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      key.current ||= crypto.randomUUID();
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
          vehicle: d.vehicle,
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
  if (receipt) return <RequestReceipt id={receipt} />;
  return (
    <form
      onSubmit={submit}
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
            <DialogField
              label={t.transfers.pickup}
              name="pickup"
              defaultValue={d.pickup}
              required
              maxLength={300}
            />
            <DialogField
              label={t.transfers.dropoff}
              name="dropoff"
              defaultValue={d.dropoff}
              required
              maxLength={300}
            />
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
        disabled={busy}
        className="public-primary-button w-full sm:w-auto"
      >
        {busy ? t.support.submitting : c.submit}
      </button>
    </form>
  );
}
