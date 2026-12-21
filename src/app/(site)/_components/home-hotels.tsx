"use client";
import { MoreCards } from "@/modules/travel/more-cards";
import { hotelDisplayDetails } from "@/modules/travel/hotel-display-details";
import { ProductDetailAction } from "@/modules/travel/product-detail-action";
import { DetailCardLink } from "@/components/catalog/detail-card-link";
import { hotelDetailHref } from "@/modules/travel/product-detail-href";
import { Icon } from "@/components/ui/icon";
import { useEffect, useState } from "react";
import { HomeHeading, HomeSectionLink } from "./home-heading";
import {
  ContentText,
  SiteDataProvider,
  useSiteData,
  useT,
} from "@/components/content";
import {
  homeHotelFilters,
  homeProductLimits,
  type HomeHotelFilter,
} from "@/modules/travel/home-catalog-options";
import type { Product } from "@/lib/types";
import { PriceStack, ProductDiscount } from "@/components/price-stack";
import { ProductBookButton } from "@/modules/travel/product-book-button";
import { ProductField } from "@/components/catalog";
import { HomeCardRating } from "./home-card-rating";
export function HomeHotels() {
  const t = useT();
  const [filter, setFilter] = useState<HomeHotelFilter>("all");
  const [results, setResults] = useState<{
    filter: HomeHotelFilter;
    products: Product[];
    error: boolean;
  }>();
  const [retry, setRetry] = useState(0);
  const initial = useSiteData().products;
  const result = results?.filter === filter ? results : undefined;
  const products =
    filter === "all"
      ? initial.filter((p) => p.type === "hotel")
      : (result?.products ?? []);
  const loading = filter !== "all" && !result;

  useEffect(() => {
    if (filter === "all") return;
    const request = new AbortController();
    const query = new URLSearchParams({
      type: "hotel",
      homeFilter: filter,
      limit: String(homeProductLimits.hotel),
    });
    void (async () => {
      try {
        const response = await fetch(`/api/products?${query}`, {
          signal: request.signal,
        });
        if (!response.ok) throw new Error("Hotel list unavailable");
        const { data } = (await response.json()) as { data: Product[] };
        if (!request.signal.aborted)
          setResults({ filter, products: data, error: false });
      } catch {
        if (!request.signal.aborted)
          setResults({ filter, products: [], error: true });
      }
    })();
    return () => request.abort();
  }, [filter, retry]);

  return (
    <section
      id="home-hotels"
      className="site-container w-full bg-white py-10 lg:py-[60px]"
    >
      <HomeHeading contentKey="home.text-095">
        <div className="flex max-w-full flex-wrap items-center gap-2">
          {homeHotelFilters.map((value, index) => (
            <button
              key={value}
              type="button"
              data-hotel-filter={value}
              aria-pressed={filter === value}
              onClick={() => {
                if (value === filter) return;
                setResults(undefined);
                setFilter(value);
              }}
              className={`hotel-filter shrink-0 min-h-11 rounded-full px-4 text-sm font-bold transition-colors ${
                filter === value
                  ? "bg-gradient-to-r from-primary to-brand-deep text-on-primary"
                  : "bg-surface-muted text-on-surface hover:bg-surface-tinted"
              }`}
            >
              <ContentText
                contentKey={"home.text-" + String(96 + index).padStart(3, "0")}
              />
            </button>
          ))}
          <HomeSectionLink contentKey="home.attributes-007" href="/khach-san">
            <ContentText contentKey="home.text-101" />
          </HomeSectionLink>
        </div>
      </HomeHeading>

      <p
        role="status"
        className={
          products.length
            ? "sr-only"
            : "mb-4 text-body-md text-on-surface-variant"
        }
      >
        {loading
          ? t.home.loadingHotels
          : result?.error
            ? t.home.hotelsLoadError
            : products.length
              ? `${products.length} ${t.home.servicesCountSuffix}`
              : t.home.noHotelsMatch}
      </p>
      {result?.error && (
        <button
          type="button"
          className="home-booking-button relative z-20"
          onClick={() => {
            setResults(undefined);
            setRetry((value) => value + 1);
          }}
        >
          Thử lại
        </button>
      )}

      <SiteDataProvider data={{ products }}>
        <MoreCards
          count={products.length}
          className="grid grid-cols-1 gap-x-3 gap-y-6 md:grid-cols-2 lg:grid-cols-3 lg:gap-y-[30px]"
        >
          {products.map((product) => {
            const amenities = hotelDisplayDetails(product).amenities.slice(
              0,
              2,
            );
            const shortLocation =
              product.location.split(",")[0]?.trim() || product.location;

            return (
              <article
                key={product.id}
                className="group relative flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-border-default bg-white shadow-card transition-shadow hover:shadow-card-hover xl:min-h-[476px]"
                data-product-id={product.id}
              >
                <div className="relative aspect-[1.98] w-full overflow-hidden bg-surface-muted">
                  <ProductField
                    id={product.id}
                    field="image"
                    tag="img"
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                  />
                  <ProductDiscount
                    productId={product.id}
                    className="absolute top-4 left-5 rounded-full bg-promo-highlight px-[18px] py-2 text-sm font-extrabold text-on-surface"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 lg:p-6">
                  <div>
                    <div className="flex items-center justify-between text-body-sm font-body-sm mb-2 gap-2">
                      <HomeCardRating rating={product.rating} variant="hotel" />
                      <span className="inline-flex items-center gap-1 text-on-surface-variant font-label-sm text-label-sm truncate">
                        <Icon
                          name="pin"
                          size={14}
                          className="shrink-0 text-primary"
                        />
                        <span className="truncate">{shortLocation}</span>
                      </span>
                    </div>

                    <DetailCardLink href={hotelDetailHref(product.id)}>
                      <ProductField
                        id={product.id}
                        field="title"
                        tag="h3"
                        className="font-title-md text-lg font-extrabold text-on-surface line-clamp-1"
                      />
                    </DetailCardLink>

                    <div className="mt-3 flex flex-col gap-1.5 lg:min-h-[50px]">
                      {amenities.length > 0 ? (
                        amenities.map((item, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 text-body-sm font-body-sm text-on-surface-variant"
                          >
                            <Icon
                              name={"check"}
                              className="text-[16px] text-primary shrink-0"
                            />
                            <span className="truncate">{item}</span>
                          </div>
                        ))
                      ) : product.description ? (
                        <p className="text-body-sm text-on-surface-variant line-clamp-2">
                          {product.description}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <ProductDetailAction product={product} />
                  <div className="price-actions mt-1 flex flex-wrap items-end justify-between gap-2">
                    <PriceStack productId={product.id}>
                      <ProductField
                        id={product.id}
                        field="price"
                        tag="span"
                        className="text-[clamp(1.125rem,2.25vw,1.625rem)] font-extrabold leading-tight text-sale-price"
                      >
                        <span className="font-body-sm text-xs text-on-surface-variant font-normal ml-1">
                          {t.home.perNight}
                        </span>
                      </ProductField>
                    </PriceStack>
                    <ProductBookButton
                      product={product}
                      label={t.hotels.viewRoomsBook}
                      className="home-booking-button"
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </MoreCards>
      </SiteDataProvider>
    </section>
  );
}
