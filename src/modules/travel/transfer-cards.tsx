"use client";

import type { Product } from "@/lib/types";
import { formatMoney } from "@/lib/i18n/format";
import { useT, useSiteData } from "@/components/content";
import { useCatalog } from "@/components/catalog/catalog-context";
import { transferLegPrice } from "./transfer-pricing";
import type { BookingDraft } from "./search";

export type TransferResult = Product & {
  route: string;
  vehicle: string;
  base_price: number;
  capacity: number;
  pickup: string;
  dropoff: string;
};

export function TransferCards({
  products,
  draft,
}: {
  products: TransferResult[];
  draft: BookingDraft;
}) {
  const t = useT();
  const { locale } = useSiteData();
  const catalog = useCatalog();
  return (
    <div className="public-card-grid">
      {products.map((product) => {
        const { total, nightSurcharge } = transferLegPrice(
          product.route,
          product.base_price,
          draft.departureTime,
        );
        return (
          <article
            key={product.id}
            data-service-id={product.id}
            className="public-service-card p-5"
          >
            <h2 className="font-bold text-lg">
              {t.destinations[product.pickup] || product.pickup} →{" "}
              {t.destinations[product.dropoff] || product.dropoff}
            </h2>
            <p>
              {t.transfers.vehicles[
                product.vehicle as keyof typeof t.transfers.vehicles
              ]?.label || product.title}{" "}
              ·{" "}
              {t.transfers.maxGuestsTemplate.replace(
                "{n}",
                String(product.capacity),
              )}
            </p>
            <p className="mt-3 font-bold text-xl text-primary">
              {formatMoney(total, locale)}
            </p>
            {nightSurcharge > 0 && (
              <p className="text-sm">
                {formatMoney(product.base_price, locale)} +{" "}
                {t.transfers.nightFee} {formatMoney(nightSurcharge, locale)} (
                {draft.departureTime})
              </p>
            )}
            <button
              type="button"
              className="public-primary-button mt-4"
              onClick={() =>
                catalog.open(
                  { ...product, price: product.base_price },
                  { ...draft, maxGuests: product.capacity },
                )
              }
            >
              {t.transfers.bookBtn}
            </button>
          </article>
        );
      })}
    </div>
  );
}
