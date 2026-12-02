"use client";

import {
  ContentElement,
  useSiteData,
  useT,
} from "@/components/content";
import {
  defaultRoute,
  quoteAnchor,
  transferVehicleOptions,
} from "./transfer-options";
import { formatMoney } from "@/lib/i18n/format";
import { useTransferVehicle } from "./transfers-vehicle-selection";

const fleetVehicles = [
  {
    vehicle: "4cho",
    imgAttr: "transfers.attributes-015",
  },
  {
    vehicle: "7cho",
    imgAttr: "transfers.attributes-017",
  },
  {
    vehicle: "16cho",
    imgAttr: "transfers.attributes-021",
  },
] as const;

export function TransfersFleet() {
  const { selectVehicle } = useTransferVehicle();
  const { fares, transferRoutes, transferVehicleTypes, locale } = useSiteData();
  const t = useT();
  const vehicles = transferVehicleOptions(transferVehicleTypes);
  const airportRoute = transferRoutes.find(
    (route) => route.category === defaultRoute.id,
  );
  return (
    <section className="transfer-section transfer-fleet">
      <div className="site-container">
        <h2 className="transfer-title text-center font-extrabold">{t.transfers.fleetLabel}</h2>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-10 lg:grid-cols-3">
          {fleetVehicles.map((item) => {
            const vehicle = vehicles.find(
              (option) => option.id === item.vehicle,
            );
            if (!vehicle) return null;
            const price = fares.find(
              (fare) =>
                fare.route === airportRoute?.code &&
                fare.vehicle === vehicle.id,
            )?.price;
            const routeLabel = airportRoute
              ? t.destinations[airportRoute.pickup] &&
                t.destinations[airportRoute.dropoff]
                ? `${t.destinations[airportRoute.pickup]} → ${t.destinations[airportRoute.dropoff]}`
                : airportRoute.title
              : t.transfers.airportPriceLabel;
            return (
              <article
                key={item.vehicle}
                className="flex flex-col overflow-hidden rounded-[20px] border border-brand-light bg-surface"
              >
                <div className="relative aspect-[1.75] overflow-hidden bg-surface-tinted">
                  <ContentElement
                    contentKey={item.imgAttr}
                    tag="img"
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />

                </div>

                <div className="flex flex-1 flex-col p-[18px]">
                  <h3 className="text-lg font-bold">
                    {t.transfers.vehicles[item.vehicle].label}
                  </h3>
                  <ul className="my-4 grid grid-cols-2 gap-2 text-xs">
                    <li>
                      {t.transfers.maxGuestsTemplate.replace(
                        "{n}",
                        String(vehicle.maxGuests),
                      )}
                    </li>
                  </ul>
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-2">
                    <div>
                      {price != null ? (
                        <>
                          <span className="block text-sm text-on-surface-variant">
                            {routeLabel}
                          </span>
                          <span className="text-xl font-bold text-primary">
                            {formatMoney(price, locale)}
                          </span>
                        </>
                      ) : (
                        <span className="text-sm text-on-surface-variant">
                          {t.transfers.contactForQuote}
                        </span>
                      )}
                    </div>
                    <a
                      href={quoteAnchor}
                      onClick={() => selectVehicle(item.vehicle)}
                      className="transfer-pill transfer-pill-muted px-3"
                    >
                      {t.transfers.selectVehicle}
                      <span className="sr-only">
                        {" "}
                        — {t.transfers.vehicles[item.vehicle].label}
                      </span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
