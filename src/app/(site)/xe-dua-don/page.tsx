import { CatalogScope } from "@/components/catalog/catalog-scope";
import { getSiteData } from "@/lib/catalog";
import { type ServiceSearchParams } from "@/modules/travel/service-routes";
import { bookingDraft } from "@/modules/travel/search";
import { resolveTransferPlace } from "@/modules/travel/search-places";
import { getMessages } from "@/lib/i18n";
import { SitePageFrame } from "@/components/site/site-page-frame";
import { pageMetadata } from "@/lib/page-metadata";
import { TransfersHero } from "./_components/transfers-hero";
import { TransfersFareTable } from "./_components/transfers-fare-table";
import { TransfersBenefits } from "./_components/transfers-benefits";
import { TransfersFleet } from "./_components/transfers-fleet";
import { TransfersProcess } from "./_components/transfers-process";

import { TransfersVehicleSelection } from "./_components/transfers-vehicle-selection";
import "./transfers.css";

export const generateMetadata = () => pageMetadata("transfers");

export default async function TransfersPage({
  searchParams,
}: {
  searchParams: Promise<ServiceSearchParams>;
}) {
  const params = Object.fromEntries(
    Object.entries(await searchParams).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  const data = await getSiteData("transfers");
  const labels = getMessages(data.locale).destinations;
  const places = data.destinations.map(({ code, name }) => ({
    code,
    name,
    label: labels[code] || name,
  }));
  const draft = bookingDraft(params);
  const pickup = params.pickup?.trim().slice(0, 300),
    dropoff = (params.dropoff || params.q)?.trim().slice(0, 300);
  const initial = {
    ...draft,
    pickup,
    dropoff,
    pickupCode: resolveTransferPlace(places, pickup || ""),
    dropoffCode: resolveTransferPlace(places, dropoff || ""),
  };
  return (
    <CatalogScope data={data}>
      <SitePageFrame className="transfers-page">
        <TransfersVehicleSelection
          key={JSON.stringify(initial)}
          guests={draft.guests}
        >
          <TransfersHero draft={initial} />
          <TransfersFareTable />
          <TransfersFleet />
          <TransfersBenefits />
          <TransfersProcess />
        </TransfersVehicleSelection>
      </SitePageFrame>
    </CatalogScope>
  );
}
