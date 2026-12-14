import { inquiryCopy } from "@/modules/support/inquiry-copy";
import { EmptySearchMetric } from "./empty-search-metric";
import { db } from "@/lib/db";
import { getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/locale";
import { CatalogProvider } from "@/components/catalog";
import { PublicPage } from "@/components/site/public-page";
import { FilterField } from "@/components/site/filter-field";
import Link from "next/link";
import type { BookingDraft } from "./search";
import { vietnamToday } from "./search";
import { SearchInput } from "./search-input";
import { resolveTransferPlace, transferSearchPlaces } from "./search-places";
import {
  publicFareFrom,
  publicFareWhere,
  publicProductFields,
} from "./product-visibility";
import { TransferCards, type TransferResult } from "./transfer-cards";
import { requestSearchHref } from "./service-routes";

export async function TransferSearchResults({
  locale,
  params,
  draft,
}: {
  locale: Locale;
  params: Record<string, string>;
  draft: BookingDraft;
}) {
  const t = getMessages(locale);
  const places = await transferSearchPlaces(locale);
  const choices = places.map(({ label }) => ({ label }));
  const pickup = resolveTransferPlace(places, params.pickup || "");
  const dropoff = resolveTransferPlace(places, params.dropoff || "");
  const hasEndpoints = !!(params.pickup || params.dropoff);
  const rows =
    hasEndpoints && !(pickup && dropoff)
      ? []
      : (
          await db.query<TransferResult>(
            `SELECT ${publicProductFields()},f.route,r.category,f.vehicle,f.price AS base_price,v.passenger_capacity AS capacity,
            pickup.code AS pickup,dropoff.code AS dropoff,back.price AS return_price
     ${publicFareFrom}
     LEFT JOIN translations t ON t.entity='product' AND t.entity_key=p.id AND t.locale=$1
     JOIN transfer_vehicle_types v ON v.code=f.vehicle
     LEFT JOIN transfer_routes reverse ON reverse.pickup_id=r.dropoff_id
       AND reverse.dropoff_id=r.pickup_id AND reverse.active
       AND reverse.code=dropoff.code||'_'||pickup.code
     LEFT JOIN transfer_fares back ON back.route=reverse.code AND back.vehicle=f.vehicle
       AND back.active AND EXISTS (
         SELECT 1 FROM products back_product
         WHERE back_product.id='transfer-'||back.route||'-'||back.vehicle
           AND back_product.type='transfer' AND back_product.active
       )
     WHERE ${publicFareWhere} AND f.route=pickup.code||'_'||dropoff.code
       AND ($2::text IS NULL OR pickup.code=$2) AND ($3::text IS NULL OR dropoff.code=$3)
       AND v.passenger_capacity >= $4
     ORDER BY pickup.name,dropoff.name,f.price,v.seats`,
            [locale, pickup || null, dropoff || null, draft.guests || 1],
          )
        ).rows;
  return (
    <PublicPage title={t.serviceSearch.titles.transfer}>
      <form action="/xe-dua-don" method="get" className="catalog-filters">
        <input type="hidden" name="type" value="transfer" />
        {draft.returnDate && (
          <>
            <input type="hidden" name="returnDate" value={draft.returnDate} />
            <input
              type="hidden"
              name="returnTime"
              value={draft.returnTime || ""}
            />
          </>
        )}
        <div className="catalog-search-bar">
          {(["pickup", "dropoff"] as const).map((name) => (
            <FilterField
              key={name}
              label={t.transfers[name]}
              icon="location_on"
              className="catalog-keyword-field"
            >
              <SearchInput
                name={name}
                label={t.transfers[name]}
                choices={choices}
                className="catalog-filter-control"
                defaultValue={params[name]}
              />
            </FilterField>
          ))}
          <button className="public-primary-button" type="submit">
            {t.serviceFilters.submit}
          </button>
        </div>
        <div className="catalog-refinements">
          <FilterField
            label={t.transfers.dateLabel}
            icon="calendar_today"
            className="catalog-date-field"
          >
            <input
              className="catalog-filter-control"
              type="date"
              name="date"
              min={vietnamToday()}
              defaultValue={draft.date}
            />
          </FilterField>
          <FilterField
            label={t.transfers.timeLabel}
            icon="schedule"
            className="catalog-date-field"
          >
            <input
              className="catalog-filter-control"
              type="time"
              name="departureTime"
              defaultValue={draft.departureTime}
            />
          </FilterField>
          <FilterField label={t.booking.guests} icon="group">
            <input
              className="catalog-filter-control"
              type="number"
              name="guests"
              min="1"
              max="100"
              defaultValue={draft.guests || 2}
            />
          </FilterField>
        </div>
      </form>
      <p className="my-5 text-xl font-bold" role="status">
        {t.serviceSearch.totalSummaryTemplate.replace(
          "{count}",
          String(rows.length),
        )}
      </p>
      {rows.length ? (
        <CatalogProvider>
          <TransferCards products={rows} draft={draft} />
        </CatalogProvider>
      ) : (
        <div className="public-empty-state">
          <EmptySearchMetric type="transfer" />
          <p>{t.transfers.contactForQuote}</p>
          <Link
            className="public-primary-button mt-3"
            href={requestSearchHref("transfer", params)}
          >
            {inquiryCopy[locale].title}
          </Link>
        </div>
      )}
    </PublicPage>
  );
}
