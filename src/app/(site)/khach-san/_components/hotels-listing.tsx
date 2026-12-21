"use client";

import { Icon } from "@/components/ui/icon";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSiteData, useT } from "@/components/content";
import { CustomSelect } from "@/components/ui/custom-select";
import { normalizeSearch, productSearchBlob } from "@/modules/travel/search";
import { HotelCard } from "./hotel-card";
import { HotelFilterPanel } from "./hotel-filter-panel";
import {
  areaKeywords,
  emptyFilters,
  matchesFilters,
  sortOptions,
  type ArrayFilterKey,
  type FilterState,
  type SortMode,
} from "./hotel-filters";
import type { HotelSearchState } from "./hotels-hero";

const PAGE_SIZE = 6;

function discount(price: number | null, originalPrice?: number | null) {
  return price != null && originalPrice && originalPrice > price
    ? (originalPrice - price) / originalPrice
    : 0;
}

export function HotelsListing({
  search,
  onResetSearch,
}: {
  search: HotelSearchState;
  onResetSearch: () => void;
}) {
  const { products, hotelCapacities } = useSiteData();
  const t = useT();
  const sortLabelMap: Record<SortMode, string> = {
    recommended: t.hotels.sort.recommended,
    deals: t.hotels.sort.deals,
    "price-asc": t.hotels.sort.priceAsc,
    "rating-desc": t.hotels.sort.ratingDesc,
    beach: t.hotels.sort.beach,
  };
  const [filters, setFilters] = useState<FilterState>(emptyFilters);
  const [sort, setSort] = useState<SortMode>("recommended");
  const [page, setPage] = useState(1);
  const drawer = useRef<HTMLDialogElement>(null);

  const [retry, setRetry] = useState(0);
  const [availability, setAvailability] = useState<{
    search: HotelSearchState;
    ids: Set<string> | null;
  }>();
  const hasDates = Boolean(search.checkIn && search.checkOut);
  const loading = hasDates && availability?.search !== search;
  const failed = hasDates && !loading && !availability?.ids;
  useEffect(() => {
    if (!hasDates) return;
    const controller = new AbortController();
    const query = new URLSearchParams({
      date: search.checkIn,
      returnDate: search.checkOut,
      guests: search.guests,
      roomCount: search.roomCount ?? "1",
    });
    void fetch("/api/products/availability?" + query, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const ids: string[] = await response.json();
        if (!controller.signal.aborted)
          setAvailability({ search, ids: new Set(ids) });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailability({ search, ids: null });
      });
    return () => controller.abort();
  }, [search, hasDates, retry]);

  const activeHotels = useMemo(
    () =>
      products.filter(
        (product) =>
          product.type === "hotel" &&
          product.active !== false &&
          (!hasDates || (!loading && availability?.ids?.has(product.id))),
      ),
    [products, availability, hasDates, loading],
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
    const guests = Math.ceil(
      Number(search.guests) / Number(search.roomCount ?? 1),
    );
    const matches = activeHotels.filter(
      (product) =>
        (hotelCapacities[product.id] ?? Infinity) >= guests &&
        matchesFilters(product, filters, search),
    );
    // Home promos can reference the same stay. Keep the detailed card when both match.
    const hotelName = (title: string) =>
      normalizeSearch(title).replace(/\bthe\s+/g, "");
    const detailed = matches.filter(
      (item) => item.collection_id === "hotels-collection-1",
    );
    const filtered = matches.filter(
      (item) =>
        item.collection_id !== "home-collection-2" ||
        !item.image ||
        !item.location ||
        !detailed.some(
          (other) =>
            other.image === item.image &&
            other.location === item.location &&
            other.price === item.price &&
            item.price != null &&
            hotelName(other.title) === hotelName(item.title) &&
            other.amenity_items?.length === item.amenity_items?.length &&
            item.amenity_items?.every(
              (a, i) => a.id === other.amenity_items?.[i].id,
            ),
        ),
    );
    if (sort === "price-asc")
      return filtered.sort(
        (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
      );
    if (sort === "rating-desc")
      return filtered.sort((a, b) => b.rating - a.rating);
    if (sort === "beach") {
      const nearBeach = (product: (typeof filtered)[number]) =>
        Number(productSearchBlob(product).includes("bien"));
      return filtered.sort(
        (a, b) => nearBeach(b) - nearBeach(a) || b.rating - a.rating,
      );
    }
    if (sort === "deals")
      return filtered.sort(
        (a, b) =>
          discount(b.price, b.original_price) -
          discount(a.price, a.original_price),
      );
    return filtered;
  }, [activeHotels, hotelCapacities, filters, search, sort]);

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
    onMaxPrice: (maxPrice: number) => {
      setFilters((previous) => ({ ...previous, maxPrice }));
      setPage(1);
    },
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
              <Icon name="tune" className="text-lg" />
              {t.hotels.filterMobileBtn}
            </button>
            <CustomSelect
              ariaLabel={t.hotels.sortLabel}
              buttonClassName="hotel-sort cursor-pointer"
              value={sort}
              onChange={(nextSort) => {
                setSort(nextSort as SortMode);
                setPage(1);
              }}
              options={sortOptions.map((item) => ({
                value: item.id,
                label: sortLabelMap[item.id] ?? item.label,
              }))}
            />
          </div>
        </div>

        <div className="grid gap-4">
          {visibleHotels.map((product) => (
            <HotelCard key={product.id} product={product} search={search} />
          ))}
          {loading && <p role="status">{t.home.loadingHotels}</p>}
          {failed && (
            <div role="alert">
              {t.home.hotelsLoadError}{" "}
              <button
                type="button"
                className="hotel-button"
                onClick={() => {
                  setAvailability(undefined);
                  setRetry((n) => n + 1);
                }}
              >
                {t.common.retry}
              </button>
            </div>
          )}
          {!failed && !loading && visibleHotels.length === 0 && (
            <div className="grid justify-items-center gap-4 rounded-[18px] border border-brand-light bg-surface p-8 text-center">
              <p className="font-semibold">{t.hotels.noMatchingHotels}</p>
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
              {t.hotels.showingPrefix} {start + 1}–
              {start + visibleHotels.length} {t.hotels.ofTotal} {hotels.length}{" "}
              {t.hotels.hotelsNoun}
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
                  <Icon name="chevron_left" className="text-lg" />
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
                  <Icon name="chevron_right" className="text-lg" />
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
