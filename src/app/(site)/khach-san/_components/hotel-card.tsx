"use client";
import { ProductDetailAction } from "@/modules/travel/product-detail-action";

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
    tags,
    starLabel,
    stars,
    amenities,
    policy,
    mealNote,
    unit: storedUnit,
    cta: storedCta,
  } = hotelDisplayDetails(product);
  const unit = storedUnit || t.hotels.perNight;
  const cta = storedCta || t.hotels.viewRoomsBook;
  const draft = bookingDraft({
    date: search.checkIn,
    returnDate: search.checkOut,
    guests: search.guests,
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
        {(tags.length > 0 || sale) && (
          <div className="absolute inset-x-4 top-4 flex flex-wrap gap-1.5">
            <ProductDiscount
              productId={product.id}
              className="hotel-photo-tag bg-promo-highlight text-on-surface"
            />
            {tags.map((tag, index) => (
              <span
                key={tag}
                className={`hotel-photo-tag ${index === 0 ? "bg-surface text-on-surface" : "bg-promo-highlight text-on-surface"}`}
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="hotel-card-body">
        <div className="flex flex-wrap items-start justify-between gap-2">
          {starLabel && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant sm:text-sm">
              {Boolean(stars) && (
                <span className="text-promo-highlight" aria-hidden="true">
                  {"★".repeat(stars)}
                </span>
              )}
              {starLabel}
            </div>
          )}
          <div className="ml-auto flex items-center gap-2 text-right">
            <span
              className="grid min-h-10 min-w-10 place-items-center rounded-xl bg-primary px-1.5 text-base font-extrabold text-on-primary"
              aria-label={`${t.hotels.ratingAriaPrefix} ${product.rating.toFixed(1)} ${t.hotels.ratingAriaOutOf}`}
            >
              {product.rating.toFixed(1)}
            </span>
          </div>
        </div>

        <DetailCardLink href={hotelDetailHref(product.id, draft)}>
          <ProductField
            id={product.id}
            field="title"
            tag="h3"
            className="text-xl font-extrabold leading-snug sm:text-2xl"
          />
        </DetailCardLink>
        <p className="flex items-start gap-1.5 text-sm leading-relaxed text-on-surface-variant">
          <Icon
            name="location_on"
            className="mt-0.5 shrink-0 text-base text-primary"
          />
          {product.location}
        </p>
        {amenities.length > 0 ? (
          <ul className="grid justify-items-start gap-1.5 text-xs sm:text-sm">
            {amenities.map((amenity) => (
              <li
                key={amenity}
                className="inline-flex items-start gap-1 rounded-md bg-surface-muted px-2 py-1 font-bold"
              >
                <Icon
                  name="check"
                  className="shrink-0 text-base text-primary"
                />
                {amenity}
              </li>
            ))}
          </ul>
        ) : product.description ? (
          <p className="line-clamp-2 text-sm text-on-surface-variant">
            {product.description}
          </p>
        ) : null}
        {policy && <p className="text-sm text-on-surface-variant">{policy}</p>}

        <div className="mt-auto grid justify-items-start gap-1.5 pt-1">
          <PriceStack productId={product.id} className="hotel-card-price">
            <ProductField
              id={product.id}
              field="price"
              tag="span"
              className={`text-[1.6rem] font-extrabold ${sale ? "text-sale-price" : "text-primary"}`}
            >
              <span className="ml-1 text-sm font-normal text-on-surface-variant">
                {unit}
              </span>
            </ProductField>
          </PriceStack>
          {mealNote && (
            <p className="text-sm text-on-surface-variant">{mealNote}</p>
          )}
          <ProductDetailAction product={product} draft={draft} />
          <button
            type="button"
            className="hotel-button relative z-20"
            onClick={() =>
              catalog.open(
                product,
                bookingDraft({
                  date: search.checkIn,
                  returnDate: search.checkOut,
                  guests: search.guests,
                }),
              )
            }
          >
            {cta}
          </button>
        </div>
      </div>
    </article>
  );
}
