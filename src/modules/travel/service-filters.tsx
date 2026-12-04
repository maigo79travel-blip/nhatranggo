"use client";

import { useState } from "react";
import Form from "next/form";
import Link from "next/link";
import { FilterField } from "@/components/site/filter-field";
import { PublicIcon } from "@/components/site/public-ui";
import { useT } from "@/components/content";
import { CustomSelect } from "@/components/ui/custom-select";
import { SearchInput, type SearchChoice } from "./search-input";
import { nextDate, type BookingDraft } from "./search";

import { serviceRoutes, type ServiceType } from "./service-routes";

export function ServiceFilters({
  type,
  params,
  resetHref,
  choices,
  draft,
  destinations,
  today,
}: {
  type: Exclude<ServiceType, "tour" | "combo">;
  params: Record<string, string>;
  resetHref: string;
  choices: SearchChoice[];
  draft: BookingDraft;
  destinations: { id: string; name: string; code?: string }[];
  today: string;
}) {
  const t = useT();
  const [arrival, setArrival] = useState(draft.date || "");
  const [checkout, setCheckout] = useState(draft.returnDate || "");
  return (
    <Form
      action={serviceRoutes[type]}
      scroll={false}
      className="catalog-filters"
      aria-label={t.serviceFilters.filterAria}
    >
      <div className="catalog-search-bar">
        <FilterField
          label={t.blog.keywordLabel}
          icon="search"
          className="catalog-keyword-field"
        >
          <SearchInput
            name="q"
            className="catalog-filter-control"
            label={t.blog.keywordLabel}
            choices={choices}
            defaultValue={params.q}
            defaultChoice={choices.find(
              (item) =>
                (params.productId && item.id === params.productId) ||
                (params.area && item.area === params.area),
            )}
            placeholder={t.serviceFilters.keywordPlaceholder}
          />
        </FilterField>
        <FilterField
          label={t.serviceFilters.destinationLabel}
          icon="location_on"
          className="catalog-destination-field"
        >
          <CustomSelect
            name="destination"
            ariaLabel={t.serviceFilters.destinationLabel}
            searchable
            searchPlaceholder={t.serviceFilters.searchDestination}
            defaultValue={params.destination || ""}
            buttonClassName="catalog-filter-control cursor-pointer"
            options={[
              { value: "", label: t.serviceFilters.destinationAll },
              ...destinations.map((destination) => ({
                value: destination.id,
                label: destination.code
                  ? (t.destinations[destination.code] ?? destination.name)
                  : destination.name,
              })),
            ]}
          />
        </FilterField>
        <button
          className="public-primary-button catalog-search-submit"
          type="submit"
          aria-label={t.serviceFilters.submit}
        >
          <PublicIcon name="search" className="text-xl" />
          <span className="hidden sm:inline">{t.serviceFilters.submit}</span>
        </button>
      </div>

      <div className="catalog-refinements">
        <FilterField
          label={type === "hotel" ? t.booking.checkIn : t.booking.useDate}
          icon="calendar_month"
          className="catalog-date-field"
        >
          <input
            className="catalog-filter-control"
            type="date"
            name="date"
            value={arrival}
            required={type === "hotel" && Boolean(checkout)}
            onChange={(event) => {
              const next = event.target.value;
              setArrival(next);
              if (!next) setCheckout("");
              else if (checkout && checkout <= next)
                setCheckout(nextDate(next));
            }}
            min={today}
          />
        </FilterField>
        {type === "hotel" && (
          <FilterField
            label={t.booking.checkOut}
            icon="event_available"
            className="catalog-date-field"
          >
            <input
              className="catalog-filter-control"
              type="date"
              name="returnDate"
              value={checkout}
              onChange={(event) => setCheckout(event.target.value)}
              required={Boolean(arrival)}
              min={arrival ? nextDate(arrival) : today}
            />
          </FilterField>
        )}
        {type === "hotel" && (
          <FilterField
            label={t.serviceFilters.categoryLabel}
            icon="hotel_class"
          >
            <CustomSelect
              name="category"
              ariaLabel={t.serviceFilters.categoryLabel}
              defaultValue={params.category || ""}
              buttonClassName="catalog-filter-control cursor-pointer"
              options={[
                { value: "", label: t.serviceFilters.categoryAll },
                { value: "3 sao", label: t.hotels.category3Star },
                { value: "4 sao", label: t.hotels.category4Star },
                { value: "5 sao", label: t.hotels.category5Star },
                { value: "resort", label: t.hotels.categoryResort },
              ]}
            />
          </FilterField>
        )}
        <FilterField
          label={t.booking.guests}
          icon="group"
          className="catalog-guests-field"
        >
          <input
            className="catalog-filter-control"
            type="number"
            name="guests"
            min={1}
            max={100}
            defaultValue={draft.guests ?? 2}
          />
        </FilterField>
        <Link className="catalog-reset" href={resetHref} scroll={false}>
          <PublicIcon name="restart_alt" className="text-xl" />
          {t.serviceFilters.resetFilters}
        </Link>
      </div>
    </Form>
  );
}
