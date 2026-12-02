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
import { TransferHeading, TransferIcon } from "./transfers-ui";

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
  const routeIcon =
    transferRoutes.find((route) => route.id === routeTab)?.icon || "route";

  return (
    <section className="transfer-section">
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
              <TransferIcon className="text-lg">{tab.icon}</TransferIcon>
              {t.transfers.routes[tab.id].tableLabel}
            </button>
          ))}
        </div>

        <div className="rounded-[22px] bg-surface p-3 sm:p-5">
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
                      <TransferIcon className="mb-1 block text-lg">
                        {vehicle.icon}
                      </TransferIcon>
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
                    <td colSpan={vehicles.length + 2}>
                      {t.common.noResults}
                    </td>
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
                          <TransferIcon className="transfer-feature-icon text-xl">
                            {routeIcon}
                          </TransferIcon>
                          <div><p className="font-bold">{routeTitle}</p><small>{transferTerms(row.code,t.transfers)}</small></div>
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
                              })
                            }
                          >
                            {t.transfers.bookBtn}{" "}
                            <TransferIcon className="text-base">
                              arrow_forward
                            </TransferIcon>
                          </button>
                        ) : (
                          <Link className="transfer-button" href={{pathname:"/yeu-cau",query:{type:"transfer",pickup:t.destinations[row.pickup] || row.pickup,dropoff:t.destinations[row.dropoff] || row.dropoff,vehicle:selectedVehicle}}}>
                            {t.common.requestQuote}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex flex-wrap justify-between gap-2 rounded-2xl bg-surface-muted px-5 py-4 text-sm text-on-surface-variant">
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
        </div>
      </div>
    </section>
  );
}
