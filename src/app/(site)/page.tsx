import { CatalogScope } from "@/components/catalog/catalog-scope";
import { contentImageUrl } from "@/lib/content-values";
import { getHomeNavigation } from "./_components/home-navigation";
import {
  hotelSearchChoices,
  transferSearchPlaces,
} from "@/modules/travel/search-places";
import {
  serviceRoutes,
  type ServiceType,
} from "@/modules/travel/service-routes";
import { getPublicLocale, getSiteData } from "@/lib/catalog";
import "./home.css";
import { SitePageFrame } from "@/components/site/site-page-frame";
import { HomeHero } from "./_components/home-hero";
import { HomeFlashDeals } from "./_components/home-flash-deals";
import { HomeHotels } from "./_components/home-hotels";
import { HomeTours } from "./_components/home-tours";
import { HomeTransfers } from "./_components/home-transfers";
import { HomeDestinations } from "./_components/home-destinations";
import { HomeOfferBanner } from "./_components/home-offer-banner";
import { HomeArticles } from "./_components/home-articles";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const { service } = await searchParams;
  const initialType =
    service && Object.hasOwn(serviceRoutes, service)
      ? (service as ServiceType)
      : "hotel";
  const locale = await getPublicLocale();
  const [data, navigation, hotelChoices, transferChoices] = await Promise.all([
    getSiteData("home"),
    getHomeNavigation(),
    hotelSearchChoices(),
    transferSearchPlaces(locale),
  ]);
  const heroImage = contentImageUrl(
    data.content["home.hero-image"]?.value,
    "/images/figma/hero-beach.png",
  );
  return (
    <CatalogScope data={data}>
      <SitePageFrame className="home-page">
        <HomeHero
          image={heroImage}
          search={{
            initialType,
            suggestions: navigation.suggestions,
            hotelChoices,
            transferChoices: transferChoices.map(({ label }) => ({ label })),
          }}
        />
        <HomeFlashDeals products={data.products} />
        <HomeHotels />
        <HomeTours />
        <HomeTransfers />
        <HomeDestinations destinations={navigation.destinations} />
        <HomeArticles />
        {data.products.some((product) => product.type === "combo") && (
          <HomeOfferBanner />
        )}
      </SitePageFrame>
    </CatalogScope>
  );
}
