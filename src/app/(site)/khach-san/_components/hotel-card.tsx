"use client";
import { Icon } from "@/components/ui/icon";
import type { Product } from "@/lib/types";
import { ProductField } from "@/components/catalog";
import { useCatalog } from "@/components/catalog/catalog-context";
import { useT } from "@/components/content";
import { PriceStack, ProductDiscount } from "@/components/price-stack";
import { DetailCardLink } from "@/components/catalog/detail-card-link";
import { hotelDetailHref } from "@/modules/travel/product-detail-href";
import { hotelDisplayDetails } from "@/modules/travel/hotel-display-details";
import { bookingDraft } from "@/modules/travel/search";
import type { HotelSearchState } from "./hotels-hero";

export function HotelCard({
  product,
  search,
}: {
  product: Product;
  search: HotelSearchState;
}) {
  const t = useT();
  const catalog = useCatalog();
  const {
    starLabel,
    stars,
    unit: storedUnit,
    cta: storedCta,
  } = hotelDisplayDetails(product);
  const unit = storedUnit || t.hotels.perNight;
  const cta = storedCta || t.hotels.viewRoomsBook;
  const draft = bookingDraft({
    date: search.checkIn,
    returnDate: search.checkOut,
    guests: search.guests,
    roomCount: search.roomCount,
    childAges: search.childAges,
  });
  const sale =
    product.price != null &&
    product.original_price != null &&
    product.original_price > product.price;

  return (
    <article data-product-id={product.id} className="hotel-card relative">
      <div className="hotel-card-picture">
        <ProductField
          id={product.id}
          field="image"
          tag="img"
          alt={product.title}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <ProductDiscount
          productId={product.id}
          className="hotel-photo-tag absolute left-3 top-3 bg-promo-highlight text-on-surface"
        />
      </div>
      <div className="hotel-card-body">
        {(starLabel || product.rating > 0) && (
          <div className="flex items-center justify-between gap-2">
            {starLabel &&
              (stars ? (
                <span
                  role="img"
                  aria-label={starLabel}
                  className="tracking-wider text-promo-highlight"
                >
                  {"★".repeat(stars)}
                </span>
              ) : (
                <span className="text-sm font-semibold">{starLabel}</span>
              ))}
            {product.rating > 0 && (
              <span
                className="ml-auto rounded-lg bg-primary px-2 py-1 text-sm font-extrabold text-on-primary"
                aria-label={
                  t.hotels.ratingAriaPrefix +
                  " " +
                  product.rating.toFixed(1) +
                  " " +
                  t.hotels.ratingAriaOutOf
                }
              >
                {product.rating.toFixed(1)}
              </span>
            )}
          </div>
        )}
        <DetailCardLink href={hotelDetailHref(product.id, draft)}>
          <ProductField
            id={product.id}
            field="title"
            tag="h3"
            className="line-clamp-2 text-lg font-extrabold leading-snug hover:text-primary sm:text-xl xl:text-2xl"
          />
        </DetailCardLink>
        {product.location && (
          <p className="flex items-start gap-1.5 text-sm text-on-surface-variant">
            <Icon
              name="location_on"
              className="mt-0.5 shrink-0 text-base text-primary"
            />
            <span className="line-clamp-2">{product.location}</span>
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
          <PriceStack productId={product.id} className="hotel-card-price">
            <ProductField
              id={product.id}
              field="price"
              tag="span"
              className={`text-2xl font-extrabold ${sale ? "text-sale-price" : "text-primary"}`}
            >
              <span className="ml-1 text-sm font-normal text-on-surface-variant">
                {unit}
              </span>
            </ProductField>
          </PriceStack>
          <button
            type="button"
            className="hotel-button relative z-20 w-full sm:w-auto"
            onClick={() => catalog.open(product, draft)}
          >
            {cta}
          </button>
        </div>
      </div>
    </article>
  );
}
