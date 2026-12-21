"use client";
import { useEffect, useRef, useState } from "react";
import { ContentElement, useSiteData, useT } from "@/components/content";
import { CustomSelect } from "@/components/ui/custom-select";
import { Icon } from "@/components/ui/icon";
import { BookingDialogContent } from "@/components/catalog/booking-dialog";
import { useRequestLabels } from "@/components/catalog/request-controls";
import { defaultRoute, transferVehicleOptions } from "./transfer-options";
import { useTransferVehicle } from "./transfers-vehicle-selection";
import type { BookingDraft } from "@/modules/travel/search";
export function TransfersHero({ draft }: { draft: BookingDraft }) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const target = section.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => {
      target.toggleAttribute("data-in-view", entry.isIntersecting);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  const { vehicle: chosen, selectVehicle } = useTransferVehicle();
  const {
    content,
    locale,
    fares,
    products,
    destinations,
    transferRoutes: routes,
    transferVehicleTypes,
  } = useSiteData();
  const t = useT();
  const initialRoute =
    routes.find(
      (r) =>
        r.pickup === defaultRoute.pickup && r.dropoff === defaultRoute.dropoff,
    ) ??
    routes.find((r) => r.category === defaultRoute.id) ??
    routes[0];
  const [pickup, setPickup] = useState(
    draft.pickupCode ??
      (draft.pickup ? "" : undefined) ??
      initialRoute?.pickup ??
      destinations[0]?.code ??
      "",
  );
  const [dropoff, setDropoff] = useState(
    draft.dropoffCode ??
      (draft.dropoff ? "" : undefined) ??
      initialRoute?.dropoff ??
      destinations[1]?.code ??
      "",
  );
  const destinationOptions = destinations.map((d) => ({
    value: d.code,
    label: t.destinations[d.code] ?? d.name,
  }));
  const vehicles = transferVehicleOptions(transferVehicleTypes);
  const labels = useRequestLabels();
  const heading = ["027", "028", "029"]
    .map((key) => content["transfers.text-" + key]?.value)
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter(Boolean)
    .join(" ");
  const current = vehicles.find((v) => v.id === chosen) ?? vehicles[0];
  const [revision, setRevision] = useState(0);
  const [roundTrip, setRoundTrip] = useState(Boolean(draft.returnDate));
  if (!current) return <p>{t.errors.transferUnavailable}</p>;
  const vehicle = current.id;
  const route = pickup + "_" + dropoff;
  const product = products.find(
    (p) => p.id === "transfer-" + route + "-" + vehicle,
  );
  const fare = fares.find((f) => f.route === route && f.vehicle === vehicle);
  const location =
    destinationOptions.find((d) => d.value === pickup)?.label || pickup;
  const destination =
    destinationOptions.find((d) => d.value === dropoff)?.label || dropoff;
  const title =
    location +
    " → " +
    destination +
    " · " +
    t.transfers.vehicles[vehicle].label;
  return (
    <section
      ref={section}
      id="bao-gia-xe"
      className="scroll-mt-20 bg-surface-tinted py-6 lg:py-8"
    >
      <div className="site-container">
        <h1 className="mb-6 text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
          {heading || labels.transfer}
        </h1>

        <BookingDialogContent
          key={revision}
          product={{
            id: "transfer-" + route + "-" + vehicle,
            type: "transfer",
            title,
            location: title,
            description: "",
            rating: 0,
            image: "",
            price: product && fare ? fare.price : null,
          }}
          initialValues={{
            ...draft,
            pickup: location,
            dropoff: destination,
            pickupCode: pickup,
            dropoffCode: dropoff,
            vehicle,
            vehicleLabel: t.transfers.vehicles[vehicle].label,
            roundTrip,
            maxGuests: current.maxGuests,
          }}
          transferForm={{
            reset: () => setRevision((n) => n + 1),
            pickupAddress: draft.pickupCode ? "" : draft.pickup,
            dropoffAddress: draft.dropoffCode ? "" : draft.dropoff,
            swap: () => {
              setPickup(dropoff);
              setDropoff(pickup);
            },
            tripType: (
              <div
                className="flex max-w-md rounded-xl border border-border-default text-sm font-semibold"
                role="group"
                aria-label={t.transfers.tripTypeAria}
              >
                {[false, true].map((v) => (
                  <label
                    key={String(v)}
                    className={`relative flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl p-2 text-center has-[:focus-visible]:ring-2 ${roundTrip === v ? "bg-surface-brand text-primary" : ""}`}
                  >
                    <input
                      name="tripType"
                      type="radio"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      checked={roundTrip === v}
                      value={v ? "round-trip" : "one-way"}
                      onChange={() => setRoundTrip(v)}
                    />
                    {
                      (v ? t.transfers.roundTrip : t.transfers.oneWay).split(
                        " (",
                      )[0]
                    }
                  </label>
                ))}
              </div>
            ),
            pickupSelect: (
              <CustomSelect
                id="pickup-select"
                placeholder={t.transfers.searchPickup}
                ariaLabel={labels.pickupArea}
                searchable
                required
                searchPlaceholder={t.transfers.searchPickup}
                buttonClassName="transfer-field [&_.truncate]:whitespace-normal [&_.truncate]:break-words min-h-14 rounded-xl px-3 py-2 text-sm font-bold hover:bg-surface-tinted"
                leadingIcon={
                  <Icon name="location_on" className="shrink-0 text-primary" />
                }
                fieldLabel={
                  <span className="mb-0.5 block text-xs font-normal text-on-surface-variant">
                    {labels.pickupArea}
                  </span>
                }
                value={pickup}
                onChange={setPickup}
                options={destinationOptions}
              />
            ),
            dropoffSelect: (
              <CustomSelect
                id="dropoff-select"
                placeholder={t.transfers.searchDropoff}
                ariaLabel={labels.dropoffArea}
                searchable
                required
                searchPlaceholder={t.transfers.searchDropoff}
                buttonClassName="transfer-field [&_.truncate]:whitespace-normal [&_.truncate]:break-words min-h-14 rounded-xl px-3 py-2 text-sm font-bold hover:bg-surface-tinted"
                leadingIcon={
                  <Icon name="flag" className="shrink-0 text-primary" />
                }
                fieldLabel={
                  <span className="mb-0.5 block text-xs font-normal text-on-surface-variant">
                    {labels.dropoffArea}
                  </span>
                }
                value={dropoff}
                onChange={setDropoff}
                options={destinationOptions}
              />
            ),
            maxPassengers: Math.max(...vehicles.map((v) => v.maxGuests)),
            recommend: (count) => {
              const next = vehicles.find((v) => v.maxGuests >= count);
              if (next) selectVehicle(next.id);
            },
            vehicles: (count, bags) => (
              <div className="grid gap-3">
                {bags > 0 &&
                  count + bags > current.maxGuests &&
                  vehicles.some((v) => v.maxGuests > current.maxGuests) && (
                    <p className="text-sm font-semibold text-primary">
                      {
                        {
                          vi: "Gợi ý khi mang nhiều hành lý",
                          en: "For extra luggage",
                          ru: "При большом багаже",
                          zh: "行李较多时建议",
                          ko: "짐이 많을 때 추천",
                        }[locale]
                      }{" "}
                      ·{" "}
                      {
                        t.transfers.vehicles[
                          (
                            vehicles.find((v) => v.maxGuests >= count + bags) ??
                            vehicles[vehicles.length - 1]
                          ).id
                        ].label
                      }
                    </p>
                  )}
                {vehicles.map((v) => (
                  <button
                    type="button"
                    key={v.id}
                    disabled={count > v.maxGuests}
                    data-veh={v.id}
                    aria-pressed={v.id === vehicle}
                    onClick={() => selectVehicle(v.id)}
                    className={`vehicle-chip disabled:opacity-45 disabled:cursor-not-allowed flex min-h-20 items-center gap-3 rounded-2xl border p-3 text-left transition-colors hover:border-primary md:gap-5 ${v.id === vehicle ? "border-primary bg-surface-tinted ring-1 ring-primary" : "border-border-default"}`}
                  >
                    <ContentElement
                      contentKey={
                        {
                          "4cho": "transfers.attributes-015",
                          "7cho": "transfers.attributes-017",
                          "16cho": "transfers.attributes-021",
                        }[v.id]
                      }
                      tag="img"
                      className="aspect-[1.65] w-[32%] max-w-36 rounded-xl object-cover"
                    />
                    <span className="flex-1">
                      <strong className="block text-lg lg:text-xl">
                        {t.transfers.vehicles[v.id].label}
                      </strong>
                      <span className="mt-1 block text-sm text-on-surface-variant">
                        {t.booking.maxGuests} {v.maxGuests} {t.hotels.guestUnit}
                      </span>
                    </span>
                    <span
                      className={`h-5 w-5 shrink-0 rounded-full border p-1 bg-clip-content ${v.id === vehicle ? "border-primary bg-primary" : "border-border-default"}`}
                    />
                  </button>
                ))}
              </div>
            ),
          }}
        />
      </div>
    </section>
  );
}
