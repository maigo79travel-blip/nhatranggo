"use client";
import Link from "next/link";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { useT, useSiteData } from "@/components/content";
import { DialogField } from "@/components/catalog/dialog-field";
import { DateInput } from "@/components/ui/date-input";
import { Icon } from "@/components/ui/icon";
import { bookingFormCopy } from "@/components/catalog/booking-form-copy";
import { useRequestLabels } from "@/components/catalog/request-controls";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { formatMoney, formatCalendarDate } from "@/lib/i18n/format";
import type { Product } from "@/lib/types";
import { normalizePhoneInput } from "@/modules/support/phone-input";
import { RequestReceipt } from "@/modules/support/request-receipt";
import { createSubmissionKey } from "@/modules/support/submission-key";
import { formatTripSummary } from "@/modules/support/trip-summary";
import { partyText, PartyFields } from "./party";
import { hotelDetailHref } from "./product-detail-href";
import { nextDate, vietnamToday, type BookingDraft } from "./search";
import { roomSummary } from "./room-summary";
import type { PublicHotelRoom } from "./hotel-detail";
import { hotelDetailCopy } from "./hotel-detail-copy";
import { stayCopy } from "./stay-copy";

const card =
  "min-w-0 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm sm:p-6";
const heading =
  "flex items-center gap-3 text-xl font-extrabold tracking-tight sm:text-2xl";
const control =
  "block min-h-12 w-full min-w-0 rounded-xl border border-border-default bg-surface px-3 py-2 text-base font-normal focus:border-primary";
const hour = (h: number) => String(h).padStart(2, "0") + ":00";

export function HotelRequest({
  hotel,
  initialRooms,
  initial,
}: {
  hotel: Pick<Product, "id" | "title" | "image" | "price">;
  initialRooms: PublicHotelRoom[];
  initial: BookingDraft;
}) {
  const { locale } = useSiteData(),
    t = useT(),
    copy = stayCopy[locale],
    roomsCopy = hotelDetailCopy[locale],
    labels = partyText[locale],
    contact = useRequestLabels(),
    formCopy = bookingFormCopy[locale];
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(
    !initial.date ||
      !initial.returnDate ||
      (!initial.roomId && initialRooms.length > 0),
  );
  const [rooms, setRooms] = useState(initialRooms);
  const [loading, setLoading] = useState(false),
    [loadFailed, setLoadFailed] = useState(false),
    [revision, retry] = useState(0);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ id: string; summary: string }>();
  const submissionKey = useRef("");
  const {
    date = "",
    returnDate = "",
    roomId = "",
    guests = 2,
    roomCount = 1,
    childAges = "",
  } = draft;
  const nights =
    date && returnDate > date
      ? (Date.parse(returnDate) - Date.parse(date)) / 86400000
      : 0;
  const children = childAges ? childAges.split(",").length : 0;
  const room = rooms.find((r) => r.id === roomId);
  const roomNeeded = initialRooms.length > 0 || rooms.length > 0;
  const price = roomNeeded ? room?.price : hotel.price;
  const inquiry = price == null || (!room && roomCount > 1);
  const unavailable =
    room && (!room.available || (room.remaining ?? Infinity) < roomCount);
  const tooMany = room && room.capacity * roomCount < guests;
  const issue = unavailable
    ? roomsCopy.unavailable
    : tooMany
      ? t.errors.roomCapacityExceeded
      : roomNeeded && !room && roomId
        ? t.errors.roomTypeInvalid
        : "";
  const canBook =
    !!nights && (!roomNeeded || !!room) && !loading && !loadFailed && !issue;
  const money = (value: number) => formatMoney(value, locale);
  const image = room && isPublicImageUrl(room.image) ? room.image : hotel.image;
  const duration =
    nights +
    " " +
    (locale === "en" && nights === 1 ? "night" : roomsCopy.nights);
  const guestSummary = [
    guests - children + " " + labels.adults.toLowerCase(),
    children ? children + " " + labels.children.toLowerCase() : "",
    roomCount + " " + labels.roomUnit,
    nights ? duration : "",
  ]
    .filter(Boolean)
    .join(" · ");
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  const editBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      !nights ||
      (!revision && date === initial.date && returnDate === initial.returnDate)
    ) {
      setRooms(initialRooms);
      setLoading(false);
      setLoadFailed(false);
      return;
    }
    const abort = new AbortController();
    setLoading(true);
    setLoadFailed(false);
    fetch(
      "/api/products/" +
        encodeURIComponent(hotel.id) +
        "?" +
        new URLSearchParams({ date, returnDate }),
      { signal: abort.signal, cache: "no-store" },
    )
      .then(async (r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (!abort.signal.aborted) setRooms(data.rooms);
      })
      .catch(() => {
        if (!abort.signal.aborted) setLoadFailed(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [
    date,
    returnDate,
    nights,
    revision,
    initial.date,
    initial.returnDate,
    initialRooms,
    hotel.id,
  ]);
  function patch(changes: BookingDraft) {
    setDraft((prev) => ({ ...prev, ...changes }));
    setError("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !canBook) return;
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const name = field("name");
    const notes = [
      field("email") && "Email: " + field("email"),
      copy.reply + ": " + (field("reply") === "phone" ? contact.phone : "Zalo"),
      field("arrival") && copy.arrival + ": " + field("arrival"),
      guestSummary,
      children ? labels.age + ": " + childAges : "",
      data.has("ride") ? labels.pickup : "",
      field("notes"),
    ]
      .filter(Boolean)
      .join("\n");
    const serviceTitle = [hotel.title, room?.title].filter(Boolean).join(" · ");
    setBusy(true);
    setError("");
    try {
      submissionKey.current ||= createSubmissionKey();
      const response = await fetch(
        inquiry ? "/api/inquiries" : "/api/bookings",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            submissionKey: submissionKey.current,
            productId: hotel.id,
            name,
            phone,
            date,
            returnDate,
            guests,
            notes,
            ...(inquiry
              ? { type: "hotel", q: serviceTitle.slice(0, 300) }
              : { roomId: room?.id, roomCount }),
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          retry((n) => n + 1);
          setEditing(true);
        }
        throw Error(result.error || t.errors.submitFailed);
      }
      setReceipt({
        id: result.id,
        summary: formatTripSummary(
          {
            kind: "hotel",
            requestId: result.id,
            serviceTitle,
            customerName: name,
            phone,
            guests,
            date,
            returnDate,
            notes,
            referencePrice: inquiry ? null : price,
          },
          t,
          locale,
        ),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errors.submitFailed);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="hotel-request public-page !bg-surface-muted text-on-surface">
      <div className="mx-auto w-full max-w-[1320px] px-4 pb-12 pt-4 sm:px-7 sm:pt-6">
        <Link
          href={hotelDetailHref(hotel.id, draft) + "#hang-phong"}
          className="inline-flex min-h-10 items-center gap-2 font-semibold text-primary hover:underline"
        >
          <Icon name="arrow_back" size={19} />
          {copy.back}
        </Link>
        <header className="mb-5 mt-3 sm:mb-6">
          <h1 className="text-[clamp(1.75rem,3.2vw,2.5rem)] font-extrabold leading-tight tracking-tight">
            {copy.title}
          </h1>
          <p className="mt-2 text-on-surface-variant sm:text-lg">
            {copy.intro}
          </p>
        </header>
        {receipt ? (
          <RequestReceipt kind="hotel" {...receipt} />
        ) : (
          <form onSubmit={submit} aria-busy={busy}>
            <fieldset
              disabled={busy}
              className="grid min-w-0 gap-5 lg:grid-cols-[1.22fr_1fr]"
            >
              <section
                className={
                  card +
                  " space-y-5 [&_label]:font-semibold" +
                  (editing ? " lg:self-start" : "")
                }
              >
                <h2 className={heading}>
                  <Icon name="users" size={28} className="text-primary" />
                  {t.support.contactInfoLegend}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <DialogField
                    label={t.booking.fullName}
                    autoComplete="name"
                    placeholder={copy.name}
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                  />
                  <DialogField
                    label={t.booking.phone}
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder={copy.phone}
                    required
                    value={phone}
                    onChange={(e) =>
                      setPhone(normalizePhoneInput(e.target.value))
                    }
                    pattern="(0|\+84)[0-9]{9,10}"
                    maxLength={30}
                  />
                </div>
                <label className="block text-sm font-semibold">
                  {t.support.email}{" "}
                  <span className="font-normal text-on-surface-variant">
                    ({formCopy.optional.toLowerCase()})
                  </span>
                  <input
                    type="email"
                    autoComplete="email"
                    name="email"
                    placeholder={copy.email}
                    maxLength={254}
                    className={control + " mt-2"}
                  />
                </label>
                <div
                  className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border-subtle pb-5"
                  role="group"
                  aria-label={copy.reply}
                >
                  <span className="font-semibold max-sm:basis-full">
                    {copy.reply}
                  </span>
                  {["Zalo", contact.phone].map((label, i) => (
                    <label
                      key={label}
                      className="flex min-h-10 cursor-pointer items-center gap-2"
                    >
                      <input
                        type="radio"
                        name="reply"
                        value={i ? "phone" : "zalo"}
                        defaultChecked={!i}
                        className="size-5 accent-primary"
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <h2 className={heading}>
                  <Icon name="bed" size={28} className="text-primary" />
                  {copy.stay}
                </h2>
                <label className="grid items-center gap-2 font-semibold sm:grid-cols-[auto_1fr] sm:gap-6">
                  {copy.arrival}
                  <select name="arrival" className={control} defaultValue="">
                    <option value="">{copy.unknown}</option>
                    {Array.from({ length: 24 }, (_, i) => {
                      const h = (i + 14) % 24;
                      return (
                        <option key={h}>
                          {hour(h)} – {hour(h + 1)}
                        </option>
                      );
                    })}
                  </select>
                </label>
                <label className="flex min-h-9 cursor-pointer items-center gap-3">
                  <input
                    className="size-5 shrink-0 accent-primary"
                    type="checkbox"
                    name="ride"
                  />
                  <Icon
                    name="directions_car"
                    size={23}
                    className="shrink-0 text-primary"
                  />
                  {copy.ride}
                </label>
                <label className="block font-semibold">
                  {t.support.notes}
                  <textarea
                    name="notes"
                    className={control + " mt-2 resize-y"}
                    rows={4}
                    maxLength={1000}
                    placeholder={copy.note}
                  />
                </label>
              </section>
              <aside className={card + " flex flex-col gap-4"}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className={heading}>{copy.summary}</h2>
                  {!editing && (
                    <button
                      type="button"
                      className="flex min-h-10 items-center gap-2 font-semibold text-primary hover:underline"
                      onClick={() => setEditing(true)}
                    >
                      <Icon name="edit" size={18} />
                      {roomsCopy.edit}
                    </button>
                  )}
                </div>
                <div>
                  {isPublicImageUrl(image) && (
                    <img
                      className="mb-3 aspect-[2.65] w-full rounded-xl object-cover"
                      src={image}
                      alt={room?.title || hotel.title}
                    />
                  )}
                  <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                    {hotel.title}
                  </h3>
                  {room && (
                    <p className="mt-1 text-on-surface-variant">
                      {[room.title, roomSummary(room.description).beds]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
                {editing ? (
                  <div className="space-y-4" ref={editBox}>
                    {roomNeeded && (
                      <label className="block text-sm font-semibold">
                        {t.booking.roomType}
                        <select
                          className={control + " mt-2"}
                          required
                          name="roomId"
                          value={roomId}
                          onChange={(e) => patch({ roomId: e.target.value })}
                        >
                          <option value="">{t.booking.selectRoom}</option>
                          {rooms.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.title}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                      {(
                        [
                          ["date", t.booking.checkIn],
                          ["returnDate", t.booking.checkOut],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="min-w-0 text-sm font-semibold"
                        >
                          {label}
                          <DateInput
                            type="date"
                            name={key}
                            aria-label={label}
                            className={control + " mt-2"}
                            required
                            value={draft[key] || ""}
                            min={
                              key === "date"
                                ? vietnamToday()
                                : nextDate(date || vietnamToday())
                            }
                            onChange={(e) => {
                              const v = e.target.value;
                              patch(
                                key === "returnDate"
                                  ? { returnDate: v }
                                  : {
                                      date: v,
                                      returnDate:
                                        v && v >= returnDate
                                          ? nextDate(v)
                                          : returnDate,
                                    },
                              );
                            }}
                          />
                        </label>
                      ))}
                    </div>
                    <PartyFields expanded draft={draft} onChange={patch} />
                    <button
                      type="button"
                      disabled={!canBook}
                      className="min-h-11 w-full rounded-xl border border-primary font-bold text-primary hover:bg-surface-tinted disabled:opacity-50"
                      onClick={() => {
                        const bad = editBox.current?.querySelector<
                          HTMLInputElement | HTMLSelectElement
                        >(":invalid");
                        if (bad) bad.reportValidity();
                        else setEditing(false);
                      }}
                    >
                      {roomsCopy.apply}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 divide-x divide-border-default">
                      {[
                        [t.booking.checkIn, date],
                        [t.booking.checkOut, returnDate],
                      ].map(([label, v], i) => (
                        <div
                          key={label}
                          className={
                            "flex min-w-0 items-center gap-2 sm:gap-3 " +
                            (i ? "pl-3 sm:pl-6" : "")
                          }
                        >
                          <Icon
                            name="calendar_today"
                            className="shrink-0 text-primary max-[380px]:hidden"
                            size={23}
                          />
                          <div>
                            <p className="text-sm text-on-surface-variant">
                              {label}
                            </p>
                            <p className="font-semibold">
                              {locale === "vi"
                                ? v.split("-").reverse().join("/")
                                : formatCalendarDate(v, locale)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="flex items-center gap-3">
                      <Icon
                        name="group"
                        size={24}
                        className="shrink-0 text-primary"
                      />
                      {guestSummary}
                    </p>
                  </>
                )}
                {loading ? (
                  <p role="status">{formCopy.loading}</p>
                ) : loadFailed ? (
                  <p role="alert">
                    {t.errors.submitFailed}{" "}
                    <button
                      type="button"
                      className="font-semibold text-primary underline"
                      onClick={() => retry((n) => n + 1)}
                    >
                      {copy.retry}
                    </button>
                  </p>
                ) : issue ? (
                  <p role="alert" className="text-error">
                    {issue}
                  </p>
                ) : null}
                <div
                  className="mt-auto space-y-3 border-t border-border-default pt-4"
                  aria-live="polite"
                >
                  {canBook && !inquiry && price != null && (
                    <div className="flex flex-wrap justify-between gap-2 border-b border-border-subtle pb-3">
                      <span>
                        {money(price)} × {duration}
                        {roomCount > 1 &&
                          " × " + roomCount + " " + labels.roomUnit}
                      </span>
                      <span>{money(price * nights * roomCount)}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-lg font-bold">
                    {copy.total}
                    <strong className="text-xl text-primary sm:text-2xl">
                      {!canBook
                        ? "—"
                        : inquiry || price == null
                          ? t.common.requestQuote
                          : money(price * nights * roomCount)}
                    </strong>
                  </div>
                </div>
                {error && (
                  <p
                    role="alert"
                    className="rounded-lg bg-error/5 p-3 text-error"
                  >
                    {error}
                  </p>
                )}
                <div>
                  <button
                    disabled={!canBook || busy}
                    className="public-primary-button w-full !rounded-xl text-lg font-bold disabled:opacity-50"
                    type="submit"
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinejoin="round"
                    >
                      <path d="M21 3 3 10l8 3 3 8 7-18ZM11 13 21 3" />
                    </svg>
                    {busy ? t.booking.submitting : roomsCopy.reserve}
                  </button>
                  <p className="mt-2 text-center text-sm text-on-surface-variant">
                    {copy.pay}
                  </p>
                </div>
              </aside>
            </fieldset>
          </form>
        )}
      </div>
    </main>
  );
}
