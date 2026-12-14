"use client";

import type { Product } from "@/lib/types";
import { formatMoney } from "@/lib/i18n/format";
import { useT, useSiteData } from "@/components/content";
import { useCatalog } from "@/components/catalog/catalog-context";
import {
  transferLegPrice,
  type TransferRouteCategory,
} from "./transfer-pricing";
import type { TransferVehicle } from "@/app/(site)/xe-dua-don/_components/transfer-options";
import type { BookingDraft } from "./search";

export type TransferResult = Product & {
  route: string;
  vehicle: TransferVehicle;
  category: TransferRouteCategory;
  base_price: number;
  return_price: number | null;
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
        const outbound = transferLegPrice(
          product.route,
          product.base_price,
          draft.departureTime,
          product.category,
        );
        const roundTrip = Boolean(draft.returnDate);
        const inbound =
          roundTrip && product.return_price != null
            ? transferLegPrice(
                product.dropoff + "_" + product.pickup,
                product.return_price,
                draft.returnTime,
                product.category,
              )
            : null;
        const total =
          roundTrip && !inbound ? null : outbound.total + (inbound?.total ?? 0);
        const nightSurcharge =
          outbound.nightSurcharge + (inbound?.nightSurcharge ?? 0);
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
              {t.transfers.vehicles[product.vehicle]?.label || product.title} ·{" "}
              {t.transfers.maxGuestsTemplate.replace(
                "{n}",
                String(product.capacity),
              )}
            </p>
            <p className="mt-3 font-bold text-xl text-primary">
              {total == null
                ? t.common.requestQuote
                : formatMoney(total, locale)}
              {" · "}
              {roundTrip ? t.booking.unitRoundTrip : t.booking.unitTransfer}
            </p>
            {nightSurcharge > 0 && (
              <p className="text-sm">
                {formatMoney(
                  outbound.basePrice + (inbound?.basePrice ?? 0),
                  locale,
                )}{" "}
                + {t.transfers.nightFee} {formatMoney(nightSurcharge, locale)} (
                {draft.departureTime})
              </p>
            )}
            <button
              type="button"
              className="public-primary-button mt-4"
              onClick={() =>
                catalog.open(
                  { ...product, price: product.base_price },
                  {
                    ...draft,
                    maxGuests: product.capacity,
                    pickup: t.destinations[product.pickup] || product.pickup,
                    dropoff: t.destinations[product.dropoff] || product.dropoff,
                    pickupCode: product.pickup,
                    dropoffCode: product.dropoff,
                    returnPrice: draft.returnDate
                      ? (product.return_price ?? undefined)
                      : undefined,
                    vehicle: product.vehicle,
                    vehicleLabel:
                      t.transfers.vehicles[product.vehicle]?.label ||
                      product.vehicle,
                    routeCategory: product.category,
                  },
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
