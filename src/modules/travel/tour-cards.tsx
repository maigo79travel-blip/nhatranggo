"use client";

import Link from "next/link";
import { productDetailHref } from "./product-detail-href";
import { DetailCardLink } from "@/components/catalog/detail-card-link";
import { tourDetailCopy } from "./tour-detail-copy";
import { useCatalog } from "@/components/catalog/catalog-context";
import { SiteDataProvider, useSiteData, useT } from "@/components/content";
import { PriceStack } from "@/components/price-stack";
import { Icon } from "@/components/ui/icon";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { formatMoney } from "@/lib/i18n/format";
import type { Product } from "@/lib/types";
import type { BookingDraft } from "./search";

export function CustomTourButton() {
  const catalog = useCatalog();
  const t = useT();
  return (
    <button
      type="button"
      className="public-contact-link"
      onClick={() =>
        catalog.open(
          {
            id: "custom-tour-request",
            type: "tour",
            title: t.tours.customTourRequest,
            price: null,
            image: "",
            location: "Nha Trang",
            rating: 0,
            description: "",
          },
          { maxGuests: 100, unpricedTour: true },
        )
      }
    >
      <Icon name="edit_calendar" className="text-lg text-primary" />
      {t.tours.customTourRequest}
    </button>
  );
}

export function TourCards({
  products,
  draft,
}: {
  products: Product[];
  draft?: BookingDraft;
}) {
  const catalog = useCatalog();
  const { locale } = useSiteData();
  const t = useT();
  return (
    <SiteDataProvider data={{ products }}>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
        {products.map((product) => (
          <article
            key={product.id}
            data-service-id={product.id}
            data-product-id={product.id}
            className="group relative flex min-w-0 flex-col overflow-hidden rounded-[22px] border border-border-subtle bg-surface shadow-sm transition-[border-color,box-shadow] duration-200 hover:border-primary/30 hover:shadow-card-hover"
          >
            <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-surface-brand">
              {isPublicImageUrl(product.image) ? (
                <img
                  src={product.image}
                  alt=""
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105 motion-reduce:transition-none"
                />
              ) : (
                <Icon name="travel_explore" className="text-4xl text-primary" />
              )}
              <span className="absolute left-4 top-4 rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-xs font-bold text-primary shadow-sm">
                {product.type === "combo"
                  ? t.footer.services.combos
                  : t.nav.tours}
              </span>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:p-5">
              {(product.rating > 0 || product.location) && (
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  {product.rating > 0 && (
                    <span className="inline-flex shrink-0 items-center gap-1 font-extrabold text-sale-price">
                      <Icon name="star-filled" size={16} />
                      <span className="sr-only">
                        {t.hotels.ratingAriaPrefix}{" "}
                      </span>
                      {product.rating.toFixed(1)}
                    </span>
                  )}
                  {product.location && (
                    <span className="inline-flex min-w-0 items-center gap-1 text-on-surface-variant">
                      <Icon
                        name="location_on"
                        className="shrink-0 text-base text-primary"
                      />
                      <span className="truncate" title={product.location}>
                        {product.location}
                      </span>
                    </span>
                  )}
                </div>
              )}
              <h3
                className="min-h-[3.9rem] break-words text-lg font-extrabold leading-snug text-on-surface"
                title={product.title}
              >
                {product.type === "tour" ? (
                  <DetailCardLink
                    href={productDetailHref(product, draft)!}
                    className="rounded-md transition-colors hover:text-primary"
                  >
                    <span className="line-clamp-3">{product.title}</span>
                  </DetailCardLink>
                ) : (
                  <button
                    type="button"
                    className="line-clamp-3 w-full whitespace-normal rounded-md text-left hover:text-primary"
                    onClick={() => catalog.open(product, draft)}
                  >
                    {product.title}
                  </button>
                )}
              </h3>
              <div className="mt-auto grid gap-4 border-t border-border-subtle pt-4">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <PriceStack productId={product.id}>
                    <span
                      data-sale-price
                      className="text-2xl font-extrabold leading-tight text-sale-price"
                    >
                      {product.price == null
                        ? t.common.requestQuote
                        : formatMoney(product.price, locale)}
                    </span>
                    {product.price != null && product.type === "tour" && (
                      <span className="ml-1 text-xs text-on-surface-variant">
                        {t.tours.perGuest}
                      </span>
                    )}
                  </PriceStack>
                  {product.type === "tour" && (
                    <Link
                      href={`${productDetailHref(product, draft)}#lich-trinh`}
                      className="relative z-20 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
                    >
                      {tourDetailCopy[locale].details}
                      <Icon name="chevron_right" size={18} />
                    </Link>
                  )}
                </div>
                <button
                  type="button"
                  className="public-primary-button relative z-20 w-full rounded-xl px-4"
                  onClick={() => catalog.open(product, draft)}
                >
                  {product.price == null
                    ? t.common.requestQuote
                    : product.type === "combo"
                      ? t.home.bookCombo
                      : t.home.bookTour}
                  <Icon name="arrow_forward" size={18} />
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </SiteDataProvider>
  );
}
