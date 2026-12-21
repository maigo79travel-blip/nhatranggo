"use client";
import { partyText } from "@/modules/travel/party-text";
import { useEffect, useRef, useState } from "react";
import { DialogField } from "@/components/catalog/dialog-field";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { publicUxCopy } from "@/components/site/public-ux-copy";
import { normalizePhoneInput } from "./phone-input";
import { formatMoney, formatCalendarDate } from "@/lib/i18n/format";
import { inquiryCopy } from "./inquiry-copy";
import { useSiteData, useT } from "@/components/content";
import { SupportGuide } from "./support-guide";
export function BookingLookup({ initialId }: { initialId?: string }) {
  const { locale } = useSiteData();
  const t = useT();
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phone, setPhone] = useState("");
  const errorRef = useRef<HTMLParagraphElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
    else if (data) resultRef.current?.focus();
  }, [error, data]);
  return (
    <div className="public-form-layout">
      <div className="space-y-6 min-w-0">
        <form
          className="public-form public-form-card"
          aria-busy={busy}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError("");
            setData(null);
            try {
              const params = new URLSearchParams(
                new FormData(e.currentTarget) as unknown as Record<
                  string,
                  string
                >,
              );
              params.set("id", (params.get("id") || "").trim());
              params.set(
                "phone",
                normalizePhoneInput(params.get("phone") || ""),
              );
              const result = await fetch("/api/bookings/lookup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(Object.fromEntries(params)),
              });
              const body = await result.json();
              if (!result.ok) throw Error(body.error);
              setData({ ...body, id: params.get("id") });
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="public-form-heading">
            <div className="inline-flex p-3 rounded-xl bg-surface-brand text-primary mb-4">
              <Icon name="manage_search" className="text-3xl" />
            </div>
            <h2 className="text-2xl font-bold">{t.support.lookupTitle}</h2>
          </div>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            {publicUxCopy[locale].lookupHint}
          </p>
          <fieldset disabled={busy} className="space-y-5">
            <DialogField
              label={t.support.bookingCode}
              name="id"
              defaultValue={initialId}
              autoComplete="off"
              spellCheck={false}
              maxLength={100}
              required
            />
            <DialogField
              label={t.support.bookingPhone}
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) =>
                setPhone(normalizePhoneInput(event.target.value))
              }
              maxLength={30}
              required
            />
          </fieldset>
          <button
            type="submit"
            className="public-primary-button w-full"
            disabled={busy}
          >
            {busy ? t.support.lookingUp : t.support.lookupSubmit}
            <Icon name="search" className="text-xl" />
          </button>
        </form>
        {error && (
          <p
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="public-feedback public-feedback-error"
          >
            {error}
          </p>
        )}
        {data && (
          <div role="status" className="public-form-card space-y-4">
            <h2
              ref={resultRef}
              tabIndex={-1}
              className="scroll-mt-28 font-bold text-headline-sm"
            >
              {String(data.title)}
            </h2>
            <span
              className="public-booking-status"
              data-status={String(data.status)}
            >
              <span aria-hidden="true">●</span>
              {{
                confirmed: t.support.status.confirmed,
                completed: t.support.status.completed,
                cancelled: t.support.status.cancelled,
                contacted: t.support.status.contacted,
                pending: t.support.status.pending,
              }[String(data.status)] || String(data.status)}
            </span>
            {data.status !== "cancelled" && (
              <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {(
                  ["pending", "contacted", "confirmed", "completed"] as const
                ).map((step, i, steps) => (
                  <li
                    key={step}
                    aria-current={step === data.status ? "step" : undefined}
                    className={
                      "rounded-lg border-t-4 p-2 " +
                      (i <= steps.findIndex((s) => s === data.status)
                        ? "border-primary bg-surface-tinted font-semibold"
                        : "border-border-default")
                    }
                  >
                    {i + 1}. {t.support.status[step]}
                  </li>
                ))}
              </ol>
            )}
            {!!data.room_count && Number(data.room_count) > 1 && (
              <p>
                {partyText[locale].roomCount} · {String(data.room_count)}
              </p>
            )}
            <p>
              {t.booking.useDate}:{" "}
              {formatCalendarDate(String(data.departure_date), locale)}
            </p>
            {!!data.departure_time && (
              <p>
                {t.booking.pickupTime}:{" "}
                {String(data.departure_time).slice(0, 5)}
              </p>
            )}
            {!!data.return_date && (
              <p>
                {data.return_time ? t.booking.returnTrip : t.booking.checkOut}:{" "}
                {formatCalendarDate(String(data.return_date), locale)}
                {data.return_time
                  ? ` · ${String(data.return_time).slice(0, 5)}`
                  : ""}
              </p>
            )}
            {!!data.flight_number && (
              <p>
                {t.booking.flightNumber}: {String(data.flight_number)}
              </p>
            )}
            <p>
              {t.booking.guests}: {String(data.guests)}
            </p>
            {data.confirmed_total != null && (
              <p>
                {inquiryCopy[locale].total}:{" "}
                {formatMoney(Number(data.confirmed_total), locale)}
              </p>
            )}
            <Link
              className="inline-flex min-h-11 items-center text-primary font-bold underline underline-offset-4"
              href={"/lien-he?code=" + encodeURIComponent(String(data.id))}
            >
              {t.support.sendSupportRequest}
            </Link>
          </div>
        )}
      </div>
      <SupportGuide lookup />
    </div>
  );
}
