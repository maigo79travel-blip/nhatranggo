"use client";
import { DateInput } from "@/components/ui/date-input";
import Link from "next/link";
import { libraryText } from "./library-text";
import { PartyFields, partyText } from "@/modules/travel/party";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Form from "next/form";
import { useT, useSiteData } from "@/components/content";
import { Icon } from "@/components/ui/icon";
import { copyText } from "@/modules/support/trip-summary";
import { hotelDetailCopy } from "./hotel-detail-copy";
import { hotelDetailHref, roomDetailHref } from "./product-detail-href";
import { nextDate, vietnamToday, type BookingDraft } from "./search";
import { intlLocaleFor } from "@/lib/i18n/format";

const outline =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-default bg-surface px-4 text-sm font-semibold hover:bg-surface-tinted";
export function HotelActions({
  id,
  title,
  type = "hotel",
}: {
  id: string;
  title: string;
  type?: string;
}) {
  const { locale } = useSiteData(),
    copy = hotelDetailCopy[locale];
  const key = "nhatranggo:" + type + ":" + id;
  const [saved, setSaved] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    try {
      setSaved(localStorage.getItem(key) === "1");
    } catch {
      setSaved(false);
    }
  }, [key]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 3500);
    return () => clearTimeout(timer);
  }, [message]);
  async function share() {
    const url = location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    if (await copyText(url)) setMessage(copy.copied);
    else window.prompt(copy.share, url);
  }
  function toggle() {
    try {
      if (saved) localStorage.removeItem(key);
      else localStorage.setItem(key, "1");
      setSaved(!saved);
    } catch {
      setMessage(copy.saveError);
    }
  }
  return (
    <div className="relative flex shrink-0 flex-wrap gap-2">
      <button className={outline} onClick={share}>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          width="19"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <circle cx="5" cy="12" r="3" />
          <circle cx="18" cy="5" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="M8 10.5 15.3 6.5M8 13.5 15.3 17.5" />
        </svg>
        {copy.share}
      </button>
      <button
        className={outline + " aria-pressed:text-primary"}
        onClick={toggle}
        aria-pressed={saved}
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          width="20"
          strokeWidth="1.8"
          stroke="currentColor"
          fill={saved ? "currentColor" : "none"}
        >
          <path d="M12 21 3.6 12.4C-1 6.4 6 0 12 6c6-6 13 0 8.4 6.4Z" />
        </svg>
        {saved ? copy.saved : copy.save}
      </button>
      {saved && (
        <Link
          href="/yeu-thich"
          className="self-center text-sm font-bold text-primary underline"
        >
          {libraryText[locale][6]}
        </Link>
      )}
      {message && (
        <span
          role="status"
          className="absolute top-full z-10 mt-1 rounded-lg bg-on-surface px-3 py-2 text-xs text-surface"
        >
          {message}
        </span>
      )}
    </div>
  );
}

export function HotelSections({ links }: { links: [string, string][] }) {
  const [active, setActive] = useState(links[0][0]);
  useEffect(() => {
    function update() {
      const hash = location.hash.slice(1);
      setActive(links.find(([id]) => id === hash)?.[0] ?? links[0][0]);
    }
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [links]);
  return (
    <nav className="mt-3 flex flex-wrap justify-between border-b border-border-subtle sm:justify-start sm:gap-x-6">
      {links.map(([id, label]) => (
        <a
          key={id}
          href={"#" + id}
          aria-current={active === id ? "location" : undefined}
          onClick={() => setActive(id)}
          className={
            "inline-flex min-h-12 items-center border-b-[3px] text-xs font-semibold hover:text-primary min-[370px]:text-sm sm:px-5 sm:text-base " +
            (active === id
              ? "border-primary text-primary"
              : "border-transparent")
          }
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

export function StayEditor({
  id,
  draft,
  roomId,
  onDone,
}: {
  id: string;
  draft: BookingDraft;
  roomId?: string;
  onDone?: () => void;
}) {
  const t = useT(),
    { locale } = useSiteData(),
    copy = hotelDetailCopy[locale];
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const [party, setParty] = useState<BookingDraft>();
  const [revision, resetParty] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const section = form.current?.closest("section");
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) =>
      section.toggleAttribute("data-stay-visible", entry.isIntersecting),
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);
  const [arrival, setArrival] = useState(draft.date || "");
  const [end, setEnd] = useState(draft.returnDate || "");

  const today = vietnamToday();
  const fmt = new Intl.DateTimeFormat(intlLocaleFor(locale), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
  const dateFields = [
    {
      name: "date",
      label: locale === "vi" ? "Nhận phòng" : t.booking.checkIn,
      value: arrival,
      min: today,
    },
    {
      name: "returnDate",
      label: locale === "vi" ? "Trả phòng" : t.booking.checkOut,
      value: end,
      min: nextDate(arrival || today),
    },
  ] as const;

  function update(next: BookingDraft) {
    const href = hotelDetailHref(id, next);
    if (href !== hotelDetailHref(id, draft))
      startTransition(() => router.replace(href, { scroll: false }));
  }
  function changeDate(name: "date" | "returnDate", value: string) {
    let date = name === "date" ? value : arrival;
    let checkout = name === "returnDate" ? value : end;
    if (name === "date" && date && (!checkout || checkout <= date))
      checkout = nextDate(date);
    if (!roomId) {
      if (!value) {
        date = "";
        checkout = "";
      } else if (!date) {
        // Match the one-night default when checkout is selected first.
        date = new Date(Date.parse(checkout) - 86400000)
          .toISOString()
          .slice(0, 10);
      }
      if (value && (date < today || checkout <= date)) return;
      update({ ...draft, date, returnDate: checkout });
    }
    setArrival(date);
    setEnd(checkout);
  }

  if (roomId)
    return (
      <Form
        ref={form}
        action={roomDetailHref(id, roomId)}
        replace
        scroll={false}
        onSubmit={() => onDone?.()}
        className="grid min-w-0 gap-3"
      >
        {dateFields.map(({ name, value, min }) => (
          <label key={name} className="min-w-0 text-sm">
            {name === "date" ? t.booking.checkIn : t.booking.checkOut}
            <DateInput
              type="date"
              name={name}
              value={value}
              min={min}
              required
              className="block w-full min-w-0 rounded-lg border border-border-default bg-surface px-2 py-2 text-base font-semibold"
              onChange={(e) => changeDate(name, e.target.value)}
            />
          </label>
        ))}
        <PartyFields draft={draft} />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-primary px-4 font-bold text-on-primary"
          >
            {copy.apply}
          </button>
          <button
            type="button"
            className="min-h-11 px-2"
            onClick={() => onDone?.()}
          >
            {t.common.close}
          </button>
        </div>
      </Form>
    );

  const labels = partyText[locale];
  const total = draft.guests ?? 2;

  const rooms = draft.roomCount ?? 1;
  return (
    <>
      <form
        ref={form}
        aria-label={copy.choose}
        aria-busy={pending}
        onSubmit={(e) => e.preventDefault()}
        className="stay-filter mb-4 grid grid-cols-2 rounded-xl border border-border-subtle bg-surface-tinted p-1 text-sm font-semibold sm:grid-cols-3"
      >
        {dateFields.map(({ name, label, value, min }) => (
          <label
            key={name}
            className="relative flex min-h-11 min-w-0 cursor-pointer items-center justify-center gap-2 rounded-lg hover:bg-surface focus-within:ring-2 focus-within:ring-primary"
          >
            <Icon
              name="calendar_today"
              size={19}
              className="shrink-0 text-primary"
            />
            <span aria-hidden="true">
              {value ? fmt.format(new Date(value)) : label}
            </span>
            <input
              type="date"
              name={name}
              aria-label={
                name === "date" ? t.booking.checkIn : t.booking.checkOut
              }
              className="absolute inset-0 h-full w-full min-w-0 cursor-pointer opacity-0"
              value={value}
              min={min}
              disabled={pending}
              onKeyDown={(event) => {
                if (
                  (event.key === "Enter" || event.key === " ") &&
                  event.currentTarget.showPicker
                ) {
                  event.preventDefault();
                  event.currentTarget.showPicker();
                }
              }}
              onChange={(e) => {
                if (e.currentTarget.validity.valid)
                  changeDate(name, e.currentTarget.value);
              }}
            />
          </label>
        ))}
        <button
          type="button"
          disabled={pending}
          aria-haspopup="dialog"
          className="col-span-2 flex min-h-11 flex-wrap items-center justify-center gap-x-2 rounded-lg hover:bg-surface sm:col-span-1"
          onClick={() => dialog.current?.showModal()}
        >
          <Icon name="group" size={20} className="text-primary" />
          <span>
            {total} {locale === "vi" ? "khách" : t.hotels.guestUnit} · {rooms}{" "}
            {labels.roomUnit}
          </span>
          <Icon name="expand_more" size={17} />
        </button>
      </form>
      <dialog
        ref={dialog}
        aria-labelledby="stay-party-title"
        className="m-auto w-[min(26rem,calc(100%-1.5rem))] overflow-hidden rounded-2xl bg-surface p-0 text-on-surface shadow-xl backdrop:bg-dialog-scrim/50"
        onClose={() => {
          setParty(undefined);
          resetParty((n) => n + 1);
        }}
      >
        <form
          className="flex max-h-[88dvh] flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            if (party) update({ ...draft, ...party });
            dialog.current?.close();
          }}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-border-subtle py-4 pl-4 pr-3 sm:pl-6 sm:pr-4">
            <div>
              <h3 id="stay-party-title" className="text-xl font-bold">
                {locale === "vi" ? "Khách và phòng" : t.booking.guests}
              </h3>
              <p
                aria-live="polite"
                className="mt-0.5 text-sm text-on-surface-variant"
              >
                {party?.guests ?? total}{" "}
                {locale === "vi" ? "khách" : t.hotels.guestUnit} ·{" "}
                {party?.roomCount ?? rooms} {labels.roomUnit}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label={t.common.close}
              className="grid size-10 place-items-center rounded-full hover:bg-surface-tinted"
            >
              <Icon name="close" />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6">
            <PartyFields
              key={revision}
              draft={draft}
              expanded="dialog"
              onChange={setParty}
            />
          </div>
          <div className="shrink-0 px-4 pb-4 pt-2 sm:px-6 sm:pb-5">
            <button
              type="submit"
              className="public-primary-button w-full !rounded-xl"
            >
              {copy.apply}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
