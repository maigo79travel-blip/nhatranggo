"use client";

import Form from "next/form";
import Link from "next/link";
import { FilterField, FilterSelect } from "@/components/site/filter-field";
import { Icon } from "@/components/ui/icon";
import { useT } from "@/components/content";
import { nextDate, type BookingDraft } from "./search";

import { serviceRoutes, type ServiceType } from "./service-routes";

export function ServiceFilters({
  type,
  params,
  resetHref,
  draft,
  destinations,
  today,
}: {
  type: Exclude<ServiceType, "tour" | "combo">;
  params: Record<string, string>;
  resetHref: string;
  draft: BookingDraft;
  destinations: { id: string; name: string; code?: string }[];
  today: string;
}) {
  const t = useT();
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
          <input
            className="catalog-filter-control"
            type="search"
            name="q"
            maxLength={150}
            defaultValue={params.q}
            placeholder={t.serviceFilters.keywordPlaceholder}
          />
        </FilterField>
        <FilterSelect
          label={t.serviceFilters.destinationLabel}
          icon="location_on"
          className="catalog-destination-field"

          name="destination"
          searchable
          searchPlaceholder={t.serviceFilters.searchDestination}
          defaultValue={params.destination || ""}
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
        <button
          className="public-primary-button catalog-search-submit"
          type="submit"
          aria-label={t.serviceFilters.submit}
        >
          <Icon name="search" className="text-xl" />
          <span className="hidden sm:inline">{t.serviceFilters.submit}</span>
        </button>
      </div>

      <div className="catalog-refinements">
        <FilterField
          label={t.booking.useDate}
          icon="calendar_month"
          className="catalog-date-field"
        >
          <input
            className="catalog-filter-control"
            type="date"
            name="date"
            defaultValue={draft.date}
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
              defaultValue={draft.returnDate}
              min={draft.date ? nextDate(draft.date) : today}
            />
          </FilterField>
        )}
        {type === "hotel" && (
          <FilterSelect
            label={t.serviceFilters.categoryLabel}
            icon="hotel_class"

            name="category"
            defaultValue={params.category || ""}
            options={[
              { value: "", label: t.serviceFilters.categoryAll },
              { value: "3 sao", label: t.hotels.category3Star },
              { value: "4 sao", label: t.hotels.category4Star },
              { value: "5 sao", label: t.hotels.category5Star },
              { value: "resort", label: t.hotels.categoryResort },
            ]}
          />
        )}
        <FilterSelect
          label={t.serviceFilters.sortLabel}
          icon="sort"
          name="sort"
          defaultValue={params.sort || ""}
          options={[
            { value: "", label: t.serviceFilters.sortRecommended },
            { value: "price", label: t.tours.sort.priceAsc },
            { value: "price-desc", label: t.tours.sort.priceDesc },
            { value: "rating", label: t.tours.sort.rating },
          ]}
        />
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
          <Icon name="restart_alt" className="text-xl" />
          {t.serviceFilters.resetFilters}
        </Link>
      </div>
    </Form>
  );
}
