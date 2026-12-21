"use client";
import { useRef, useState, useEffect, Children, isValidElement } from "react";
import {
  Counter,
  TourDate,
  useRequestLabels,
} from "@/components/catalog/request-controls";
import { useSiteData, useT } from "@/components/content";
import { formatMoney } from "@/lib/i18n/format";
import { useCatalog } from "@/components/catalog/catalog-context";
import type { Product } from "@/lib/types";
import type { BookingDraft } from "./search";
import type { TourDeparture } from "./tour-departure-types";
import { Icon } from "@/components/ui/icon";

export function TourBookButton({
  product,
  initialValues = {},
  scheduled,
  departures,
}: {
  product: Product;
  initialValues?: BookingDraft;
  scheduled: boolean;
  departures: TourDeparture[];
}) {
  const { locale } = useSiteData(),
    t = useT(),
    labels = useRequestLabels(),
    catalog = useCatalog();
  const [date, setDate] = useState(initialValues.date || "");
  const [guests, setGuests] = useState(String(initialValues.guests ?? 2));
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) =>
      el.toggleAttribute("data-ticket-visible", entry.isIntersecting),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const departure = departures.find((d) => d.date === date);
  const price = departure?.price_override ?? product.price;
  const max = Math.min(100, departure?.remaining_seats ?? 100);
  return (
    <div className="space-y-5" ref={panel}>
      <a
        className="mobile-book gap-3"
        href={product.type === "combo" ? "#dat-combo" : "#dat-tour"}
      >
        {price != null && (
          <span className="text-xs">
            {formatMoney(price, locale)}
            {t.tours.perGuest}
          </span>
        )}
        <span>
          {product.type === "combo" ? t.home.bookCombo : t.home.bookTour}
        </span>
      </a>

      <div className="border-b border-border-subtle pb-4 text-sm text-on-surface-variant">
        {product.type === "combo" &&
          price != null &&
          product.original_price != null &&
          product.original_price > price && (
            <div className="mb-1 flex items-center gap-2">
              <del>{formatMoney(product.original_price, locale)}</del>
              <span className="rounded-md bg-promo-highlight px-2 py-1 text-xs font-extrabold text-on-surface">
                {t.home.dealBadgePrefix}{" "}
                {Math.round((1 - price / product.original_price) * 100)}%
              </span>
            </div>
          )}
        <strong className="text-3xl font-extrabold text-primary">
          {price == null ? t.common.requestQuote : formatMoney(price, locale)}
        </strong>{" "}
        {price != null && t.tours.perGuest}
      </div>
      <TourDate
        date={date}
        setDate={setDate}
        scheduled={scheduled}
        departures={departures}
      />
      <Counter
        label={t.booking.guests}
        value={guests}
        max={max}
        onChange={setGuests}
      />
      {(Number(guests) > max || Number(guests) < 1) && (
        <p role="alert" className="text-sm text-error">
          {t.booking.maxGuests} {max} {t.hotels.guestUnit}
        </p>
      )}
      {price != null && (
        <div
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-4 font-bold"
        >
          {labels.estimate}
          <strong className="text-xl text-primary">
            {formatMoney(price * Number(guests), locale)}
          </strong>
        </div>
      )}
      <button
        type="button"
        disabled={
          Number(guests) > max ||
          Number(guests) < 1 ||
          !Number.isInteger(Number(guests)) ||
          (scheduled && !departures.length)
        }
        className="public-primary-button w-full disabled:opacity-50"
        onClick={() =>
          catalog.open(product, {
            ...initialValues,
            date,
            guests: Number(guests),
          })
        }
      >
        {price == null
          ? t.common.requestQuote
          : product.type === "combo"
            ? t.home.bookCombo
            : t.home.bookTour}
        <Icon name="arrow_forward" />
      </button>
    </div>
  );
}

export function TourSections({
  label,
  combo = false,
  links,
  children,
}: {
  label: string;
  combo?: boolean;
  links: string[][];
  children: React.ReactNode;
}) {
  const t = useT();
  const [active, setActive] = useState(
    links.some(([id]) => id === "lich-trinh") ? "lich-trinh" : "gioi-thieu",
  );
  useEffect(() => {
    function update() {
      const id = window.location.hash.slice(1);
      if (links.some(([key]) => key === id)) setActive(id);
    }
    update();
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, [links]);
  return (
    <>
      <nav
        aria-label={label}
        className={
          "trip-tabs flex flex-wrap items-center gap-x-3 border-b border-border-subtle" +
          (combo && links.length === 1 ? " lg:hidden" : "")
        }
      >
        {links.map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === active}
            onClick={() => {
              setActive(id);
              window.history.replaceState(null, "", "#" + id);
            }}
            className={`inline-flex min-h-12 items-center border-b-[3px] px-2 text-sm font-semibold hover:text-primary ${id === active ? "border-primary text-primary" : "border-transparent"}`}
          >
            {text}
          </button>
        ))}
        <a
          href={combo ? "#dat-combo" : "#dat-tour"}
          className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-on-primary lg:hidden"
        >
          {combo ? t.home.bookCombo : t.home.bookTour}
        </a>
      </nav>
      {Children.map(children, (child) =>
        isValidElement<{ id: string }>(child) ? (
          <div hidden={child.props.id !== active}>{child}</div>
        ) : null,
      )}
    </>
  );
}
