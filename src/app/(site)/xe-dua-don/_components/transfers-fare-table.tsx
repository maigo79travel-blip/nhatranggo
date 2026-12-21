"use client";

import { useState } from "react";
import Link from "next/link";
import { useSiteData, useT } from "@/components/content";
import { useCatalog } from "@/components/catalog/catalog-context";
import brand from "@/config/brand.json";
import { formatMoney } from "@/lib/i18n/format";
import { transferRoutes, transferVehicleOptions } from "./transfer-options";
import { useTransferVehicle } from "./transfers-vehicle-selection";
import { transferTerms } from "@/modules/travel/transfer-pricing";
import { Icon } from "@/components/ui/icon";
import { TransferHeading } from "./transfers-ui";

type RouteCategory = (typeof transferRoutes)[number]["id"];

export function TransfersFareTable() {
  const [routeTab, setRouteTab] = useState<RouteCategory>("airport");
  const {
    products,
    fares,
    transferRoutes: routes,
    transferVehicleTypes,
    locale,
  } = useSiteData();
  const t = useT();
  const { vehicle: selectedVehicle } = useTransferVehicle();
  const vehicles = transferVehicleOptions(transferVehicleTypes);
  const catalog = useCatalog();
  const fareByProduct = new Map(
    fares.map((fare) => [`transfer-${fare.route}-${fare.vehicle}`, fare.price]),
  );
  const productById = new Map(products.map((product) => [product.id, product]));
  const visibleRows = routes.filter((row) => row.category === routeTab);
  const terms = Array.from(
    new Set(
      visibleRows.map((r) => transferTerms(r.code, t.transfers, r.category)),
    ),
  );
  const routeIcon =
    transferRoutes.find((route) => route.id === routeTab)?.icon || "route";

  return (
    <section id="bang-gia-xe" className="transfer-section scroll-mt-24">
      <div className="site-container">
        <TransferHeading
          eyebrow="transfers.text-071"
          titleKey="transfers.text-072"
          accent={t.transfers.fareAccent}
          underline
        >
          <p className="mt-2 text-sm text-on-surface-variant sm:text-base">
            {t.transfers.fareDescTemplate.replace("{brand}", brand.name)}
          </p>
        </TransferHeading>

        <div
          className="my-7 flex flex-wrap gap-2 sm:my-8"
          role="group"
          aria-label={t.transfers.routeGroupAria}
        >
          {transferRoutes.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={routeTab === tab.id}
              onClick={() => setRouteTab(tab.id)}
              className="transfer-pill"
            >
              <Icon name={tab.icon} className="shrink-0 text-lg" />
              {t.transfers.routes[tab.id].tableLabel}
            </button>
          ))}
        </div>

        <div className="rounded-[22px] bg-surface p-3 sm:p-5">
          {terms.length === 1 && (
            <p className="mb-3 text-sm text-on-surface-variant">{terms[0]}</p>
          )}
          <p className="mb-2 px-2 text-xs text-on-surface-variant min-[1040px]:hidden">
            {t.transfers.scrollHint}
          </p>
          <div
            className="overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label={t.transfers.fareTableAria}
          >
            <table className="transfer-fare-table w-full text-left">
              <thead>
                <tr>
                  <th scope="col" className="w-[45%] rounded-l-2xl text-left">
                    {t.transfers.routeCol}
                  </th>
                  {vehicles.map((vehicle) => (
                    <th scope="col" key={vehicle.id}>
                      <Icon
                        name={vehicle.icon}
                        className="mx-auto mb-1 block shrink-0 text-lg"
                      />
                      <span className="block">
                        {t.transfers.vehicles[vehicle.id].label}
                      </span>
                      <span className="mt-1 block text-xs font-normal">
                        {t.transfers.vehicles[vehicle.id]?.detail ??
                          t.transfers.maxGuestsTemplate.replace(
                            "{n}",
                            String(vehicle.maxGuests),
                          )}
                      </span>
                    </th>
                  ))}
                  <th scope="col" className="rounded-r-2xl">
                    {t.transfers.bookCol}
                  </th>
                </tr>
              </thead>
              <tbody>
                {!visibleRows.length && (
                  <tr>
                    <td colSpan={vehicles.length + 2}>{t.common.noResults}</td>
                  </tr>
                )}
                {visibleRows.map((row) => {
                  const routeTitle =
                    t.destinations[row.pickup] && t.destinations[row.dropoff]
                      ? `${t.destinations[row.pickup]} → ${t.destinations[row.dropoff]}`
                      : row.title;
                  const offers = vehicles.map((vehicle) => {
                    const id = `transfer-${row.code}-${vehicle.id}`;
                    const price = fareByProduct.get(id);
                    const product = productById.get(id);
                    return {
                      vehicle,
                      product:
                        product && price !== undefined
                          ? { ...product, price }
                          : null,
                    };
                  });
                  const offer = offers.find(
                    (option) => option.vehicle.id === selectedVehicle,
                  );
                  const booking = offer?.product
                    ? {
                        ...offer.product,
                        title: `${routeTitle} · ${t.transfers.vehicles[offer.vehicle.id].label}`,
                      }
                    : null;
                  return (
                    <tr key={row.code}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Icon
                            name={routeIcon}
                            className="transfer-feature-icon shrink-0 text-xl"
                          />
                          <div>
                            <p className="font-bold">{routeTitle}</p>
                            {terms.length > 1 && (
                              <small>
                                {transferTerms(
                                  row.code,
                                  t.transfers,
                                  row.category,
                                )}
                              </small>
                            )}
                          </div>
                        </div>
                      </td>
                      {offers.map(({ vehicle, product }) => (
                        <td key={vehicle.id} className="font-bold">
                          {product ? formatMoney(product.price, locale) : "—"}
                        </td>
                      ))}
                      <td>
                        {booking ? (
                          <button
                            className="transfer-button"
                            type="button"
                            onClick={() =>
                              catalog.open(booking, {
                                maxGuests: offer?.vehicle.maxGuests,
                                pickup:
                                  t.destinations[row.pickup] || row.pickup,
                                dropoff:
                                  t.destinations[row.dropoff] || row.dropoff,
                                pickupCode: row.pickup,
                                dropoffCode: row.dropoff,
                                vehicle: offer?.vehicle.id,
                                vehicleLabel: offer
                                  ? t.transfers.vehicles[offer.vehicle.id].label
                                  : undefined,
                                routeCategory: row.category,
                              })
                            }
                          >
                            {t.transfers.bookBtn}{" "}
                            <Icon
                              name="arrow_forward"
                              className="shrink-0 text-base"
                            />
                          </button>
                        ) : (
                          <button
                            className="transfer-button"
                            type="button"
                            onClick={() =>
                              catalog.open(
                                {
                                  id: `transfer-${row.code}-${selectedVehicle}`,
                                  type: "transfer",
                                  title: `${routeTitle} · ${t.transfers.vehicles[selectedVehicle].label}`,
                                  price: null,
                                  image: "",
                                  location: routeTitle,
                                  rating: 0,
                                  description: "",
                                },
                                {
                                  maxGuests: offer?.vehicle.maxGuests ?? 15,
                                  pickup:
                                    t.destinations[row.pickup] || row.pickup,
                                  dropoff:
                                    t.destinations[row.dropoff] || row.dropoff,
                                  pickupCode: row.pickup,
                                  dropoffCode: row.dropoff,
                                  vehicle: selectedVehicle,
                                  vehicleLabel:
                                    t.transfers.vehicles[selectedVehicle].label,
                                  unpricedTransfer: true,
                                  routeCategory: row.category,
                                },
                              )
                            }
                          >
                            {t.transfers.bookBtn}{" "}
                            <Icon
                              name="arrow_forward"
                              className="shrink-0 text-base"
                            />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div
            id="dieu-kien-gia-xe"
            className="mt-4 scroll-mt-24 space-y-2 rounded-2xl bg-surface-muted px-5 py-4 text-sm text-on-surface-variant"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <p>{t.transfers.fareNote}</p>
              <Link
                href="/lien-he"
                className="font-semibold text-primary hover:underline"
              >
                {locale === "vi"
                  ? `Cập nhật bảng giá ${brand.name}`
                  : t.transfers.fareUpdateLink}
              </Link>
            </div>
            <p className="text-xs">
              <strong>{t.transfers.nightSurchargeTitle}:</strong>{" "}
              {t.transfers.nightSurchargeRule}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
