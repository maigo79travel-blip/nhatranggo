"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSiteData, useT } from "@/components/content";
import Link from "next/link";
import { productSearchBlob } from "@/modules/travel/search";
import { HotelCard } from "./hotel-card";
import { HotelFilterPanel } from "./hotel-filter-panel";
import {
  areaKeywords,
  emptyFilters,
  matchesFilters,
  type ArrayFilterKey,
  type FilterState,
} from "./hotel-filters";
import type { HotelSearchState } from "./hotels-hero";

const PAGE_SIZE = 6;

export function HotelsListing({
  search,
  onResetSearch,
}: {
  search: HotelSearchState;
  onResetSearch: () => void;
}) {
  const { products, hotelCapacities } = useSiteData();
  const t = useT();
  const [filters, setFilters] = useState<FilterState>(emptyFilters);
  const [page, setPage] = useState(1);
  const drawer = useRef<HTMLDialogElement>(null);

  const activeHotels = useMemo(
    () =>
      products.filter(
        (product) => product.type === "hotel" && product.active !== false,
      ),
    [products],
  );
  const areaCounts = useMemo(() => {
    const hotelTexts = activeHotels.map(productSearchBlob);
    return Object.fromEntries(
      Object.entries(areaKeywords).map(([id, keywords]) => [
        id,
        hotelTexts.filter((text) =>
          keywords.some((keyword) => text.includes(keyword)),
        ).length,
      ]),
    );
  }, [activeHotels]);

  const hotels = useMemo(() => {
    const guests = Number(search.guests);
    const filtered = activeHotels.filter(
      (product) =>
        (hotelCapacities[product.id] ?? Infinity) >= guests &&
        matchesFilters(product, filters, search),
    );
    return filtered;
  }, [activeHotels, hotelCapacities, filters, search]);

  useEffect(() => setPage(1), [search]);

  const pageCount = Math.max(1, Math.ceil(hotels.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * PAGE_SIZE;
  const visibleHotels = hotels.slice(start, start + PAGE_SIZE);

  function toggleFilter(group: ArrayFilterKey, id: string) {
    setFilters((previous) => ({
      ...previous,
      [group]: previous[group].includes(id)
        ? previous[group].filter((item) => item !== id)
        : [...previous[group], id],
    }));
    setPage(1);
  }

  function resetFilters() {
    setFilters(emptyFilters);
    setPage(1);
    onResetSearch();
  }

  function changePage(next: number) {
    setPage(next);
    document
      .getElementById("ket-qua-khach-san")
      ?.scrollIntoView({ block: "start" });
  }

  const filterProps = {
    filters,
    areaCounts,
    onToggle: toggleFilter,
    onReset: resetFilters,
  };

  return (
    <section
      className="site-container hotel-listing"
      aria-label={t.hotels.listingAria}
    >
      <aside
        className="hotel-sidebar hidden lg:block"
        aria-label={t.hotels.filterAria}
      >
        <HotelFilterPanel {...filterProps} />
      </aside>
      <div className="min-w-0">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3 sm:mb-6">
          <div>
            <h2
              id="ket-qua-khach-san"
              tabIndex={-1}
              aria-live="polite"
              className="text-xl font-extrabold sm:text-2xl"
            >
              {hotels.length} {t.hotels.resultsSuffix}
            </h2>
            <p className="mt-2 text-sm text-on-surface-variant">
              {t.hotels.resultsRegion}
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <button
              type="button"
              className="hotel-button hotel-button-secondary hotel-mobile-filter"
              onClick={() => drawer.current?.showModal()}
            >
              <span
                className="material-symbols-outlined text-lg"
                aria-hidden="true"
              >
                tune
              </span>
              {t.hotels.filterMobileBtn}
            </button>
          </div>
        </div>

        <div className="grid gap-4">
          {visibleHotels.map((product) => (
            <HotelCard key={product.id} product={product} search={search} />
          ))}
          {visibleHotels.length === 0 && (
            <div className="grid justify-items-center gap-4 rounded-[18px] border border-brand-light bg-surface p-8 text-center">
              <p className="font-semibold">{t.hotels.noMatchingHotels}</p>
              <Link className="hotel-button" href={{ pathname: "/yeu-cau", query: { type: "hotel", q: search.query, date: search.checkIn, returnDate: search.checkOut, guests: search.guests } }}>{t.common.requestQuote}</Link>
              <button
                type="button"
                onClick={resetFilters}
                className="hotel-button"
              >
                {t.hotels.resetFiltersBtn}
              </button>
            </div>
          )}
        </div>

        {hotels.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-on-surface-variant">
              {t.hotels.showingPrefix} {start + 1}–{start + visibleHotels.length}{" "}
              {t.hotels.ofTotal} {hotels.length} {t.hotels.hotelsNoun}
            </p>
            {pageCount > 1 && (
              <nav
                className="flex items-center gap-2"
                aria-label={t.hotels.paginationAria}
              >
                <button
                  type="button"
                  className="hotel-button hotel-button-secondary"
                  aria-label={t.common.prevPage}
                  disabled={currentPage === 1}
                  onClick={() => changePage(currentPage - 1)}
                >
                  <span
                    className="material-symbols-outlined text-lg"
                    aria-hidden="true"
                  >
                    chevron_left
                  </span>
                </button>
                <span className="text-sm font-bold">
                  {currentPage} / {pageCount}
                </span>
                <button
                  type="button"
                  className="hotel-button hotel-button-secondary"
                  aria-label={t.common.nextPage}
                  disabled={currentPage === pageCount}
                  onClick={() => changePage(currentPage + 1)}
                >
                  <span
                    className="material-symbols-outlined text-lg"
                    aria-hidden="true"
                  >
                    chevron_right
                  </span>
                </button>
              </nav>
            )}
          </div>
        )}
      </div>

      <dialog
        ref={drawer}
        aria-label={t.hotels.filterAria}
        className="hotel-filter-drawer lg:hidden"
      >
        <form method="dialog" className="mb-3 flex justify-end">
          <button type="submit" className="hotel-button hotel-button-secondary">
            {t.common.close}
          </button>
        </form>
        <HotelFilterPanel {...filterProps} />
        <form method="dialog" className="sticky bottom-0 mt-4 bg-surface py-3">
          <button className="hotel-button w-full" type="submit">
            {t.hotels.viewResultsTemplate.replace(
              "{count}",
              String(hotels.length),
            )}
          </button>
        </form>
      </dialog>
    </section>
  );
}
