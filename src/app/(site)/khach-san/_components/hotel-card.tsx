"use client";

import type { Product } from "@/lib/types";
import { ProductField } from "@/components/catalog";
import { shouldOpenCard } from "@/components/catalog/catalog-card";
import { useCatalog } from "@/components/catalog/catalog-context";
import { useT } from "@/components/content";
import { PriceStack } from "@/components/price-stack";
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
  const openBooking = () =>
    catalog.open(
      product,
      bookingDraft({
        date: search.checkIn,
        returnDate: search.checkOut,
        guests: search.guests,
      }),
    );

  return (
    <article
      data-product-id={product.id}
      className="hotel-card cursor-pointer"
      onClick={(event) => {
        if (shouldOpenCard(event)) openBooking();
      }}
    >
      <div className="hotel-card-picture">
        <ProductField
          id={product.id}
          field="image"
          tag="img"
          alt={product.title}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>

      <div className="hotel-card-body">
        <ProductField
          id={product.id}
          field="title"
          tag="h3"
          className="text-xl font-extrabold leading-snug sm:text-2xl"
        />
        <p className="flex items-start gap-1.5 text-sm leading-relaxed text-on-surface-variant">
          <span
            aria-hidden="true"
            className="material-symbols-outlined mt-0.5 shrink-0 text-base text-primary"
          >
            location_on
          </span>
          {product.location}
        </p>
        {product.description && <p className="text-sm text-on-surface-variant">{product.description}</p>}
        <div className="mt-auto grid justify-items-start gap-1.5 pt-1">
          <PriceStack productId={product.id} className="hotel-card-price">
            <ProductField id={product.id} field="price" tag="span" className="text-2xl font-extrabold text-primary">
              <span className="ml-1 text-sm font-normal">{t.hotels.perNight}</span>
            </ProductField>
          </PriceStack>
          <button type="button" className="hotel-button">
            {t.hotels.viewRoomsBook}
          </button>
        </div>
      </div>
    </article>
  );
}
