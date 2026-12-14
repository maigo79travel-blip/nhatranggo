import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/icon";
import { getCurrentMessages } from "@/lib/i18n";
import { getPublicLocale } from "@/lib/catalog";
import { formatMoney } from "@/lib/i18n/format";
import { listHomeTransferRoutes } from "@/modules/travel/fare-service";
import { serviceRoutes } from "@/modules/travel/service-routes";
import { HomeHeading, HomeSectionLink } from "./home-heading";
import { transferVehicles } from "@/app/(site)/xe-dua-don/_components/transfer-options";

const categories = [
  { key: "airport", icon: "flight_takeoff" },
  { key: "intercity", icon: "route" },
  { key: "local", icon: "directions_car" },
] as const satisfies readonly {
  key: "airport" | "intercity" | "local";
  icon: IconName;
}[];

export async function HomeTransfers() {
  const [routes, t, locale] = await Promise.all([
    listHomeTransferRoutes(),
    getCurrentMessages(),
    getPublicLocale(),
  ]);
  if (!routes.length) return null;

  return (
    <section
      id="xe-dua-don"
      aria-labelledby="home-transfers-title"
      className="site-container w-full bg-surface-muted py-8 lg:py-10"
    >
      <HomeHeading
        title={<span id="home-transfers-title">{t.home.tabs.transfer}</span>}
      >
        <HomeSectionLink href={serviceRoutes.transfer}>
          {t.transfers.fareTableTitle}
        </HomeSectionLink>
      </HomeHeading>
      <div className="grid gap-4 md:grid-cols-3">
        {categories.map(({ key, icon }) => {
          const route = routes.find((item) => item.category === key);
          if (!route) return null;
          const href =
            serviceRoutes.transfer +
            "?" +
            new URLSearchParams({
              pickup: route.pickup,
              dropoff: route.dropoff,
            });
          return (
            <article
              key={route.code}
              data-home-transfer={route.code}
              className="group flex min-w-0 flex-col rounded-[22px] border border-border-subtle bg-surface p-5 shadow-card transition-shadow hover:shadow-card-hover lg:p-6"
            >
              <div className="mb-5 flex items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-brand text-primary">
                  <Icon name={icon} className="text-2xl" />
                </span>
                <span className="text-sm font-semibold text-on-surface-variant">
                  {t.transfers.routes[key].tableLabel}
                </span>
              </div>
              <h3 className="flex-1 text-lg font-extrabold leading-snug text-on-surface">
                <span className="block">
                  {t.destinations[route.pickup] || route.pickup_name}
                </span>
                <span className="mt-2 flex items-start gap-2">
                  <Icon
                    name="arrow_forward"
                    className="mt-0.5 shrink-0 text-lg text-primary"
                  />
                  <span>
                    {t.destinations[route.dropoff] || route.dropoff_name}
                  </span>
                </span>
              </h3>
              <p className="mt-3 text-sm text-on-surface-variant">
                {transferVehicles
                  .filter((vehicle) => route.vehicles.includes(vehicle.id))
                  .map((vehicle) => t.transfers.vehicles[vehicle.id].label)
                  .join(" · ")}
              </p>
              <div className="mt-6 border-t border-border-subtle pt-4">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="mb-1 text-xs font-medium text-on-surface-variant">
                      {t.serviceSearch.priceFrom}
                    </p>
                    <p className="text-2xl font-extrabold text-sale-price">
                      {formatMoney(route.price, locale)}
                    </p>
                  </div>
                  <span className="pb-0.5 text-xs text-on-surface-variant">
                    {t.transfers.oneWayNote}
                  </span>
                </div>
                <Link href={href} className="home-booking-button w-full gap-2">
                  {t.transfers.bookBtn}
                  <Icon name="arrow_forward" className="text-lg" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
