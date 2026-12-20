import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogProvider } from "@/components/catalog/catalog-provider";
import { PublicPage } from "@/components/site/public-page";
import { Icon } from "@/components/ui/icon";
import { getPublicLocale } from "@/lib/catalog";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { getMessages } from "@/lib/i18n";
import { formatMoney } from "@/lib/i18n/format";
import { getHotelDetail } from "@/modules/travel/hotel-detail";
import { hotelDetailCopy } from "@/modules/travel/hotel-detail-copy";
import {
  hotelDisplayDetails,
  hotelServicesField,
} from "@/modules/travel/hotel-display-details";
import { HotelRoomList } from "@/modules/travel/hotel-room-list";
import { bookingDraft } from "@/modules/travel/search";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await getHotelDetail(
    (await params).id,
    await getPublicLocale(),
  );
  if (!detail) return { robots: { index: false, follow: false } };
  return {
    title: detail.product.title,
    description:
      detail.product.description.slice(0, 160) || detail.product.title,
  };
}

export default async function HotelDetailPage({ params, searchParams }: Props) {
  const locale = await getPublicLocale();
  const detail = await getHotelDetail((await params).id, locale);
  if (!detail) notFound();
  const { product, rooms } = detail;
  const draft = bookingDraft(await searchParams);
  const copy = hotelDetailCopy[locale];
  const t = getMessages(locale);
  const { amenities, policy, mealNote, starLabel } =
    hotelDisplayDetails(product);
  const extra = product.content?.[hotelServicesField.key];
  const services = Array.from(
    new Set([
      ...amenities,
      ...(extra?.kind === "text" && typeof extra.value === "string"
        ? extra.value
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
        : []),
    ]),
  );
  const section =
    "rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7";
  return (
    <PublicPage
      className="[overflow-wrap:anywhere]"
      title={product.title}
      parentBreadcrumb={{ href: "/khach-san", label: t.nav.hotels }}
    >
      <CatalogProvider>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-6">
            {isPublicImageUrl(product.image) && (
              <img
                src={product.image}
                alt={product.title}
                fetchPriority="high"
                className="aspect-[16/9] w-full rounded-2xl object-cover"
              />
            )}
            <section id="gioi-thieu" className={`${section} scroll-mt-28`}>
              <h2 className="mb-4 text-xl font-bold">{copy.overview}</h2>
              {starLabel && (
                <p className="mb-3 text-sm font-semibold text-primary">
                  {starLabel}
                </p>
              )}
              {product.location && (
                <p className="mb-4 flex items-start gap-2 text-sm text-on-surface-variant">
                  <Icon name="location_on" className="shrink-0 text-primary" />
                  {product.location}
                </p>
              )}
              {product.description && (
                <p className="whitespace-pre-line leading-relaxed text-on-surface-variant">
                  {product.description}
                </p>
              )}
            </section>
            {services.length > 0 && (
              <section id="dich-vu" className={`${section} scroll-mt-28`}>
                <h2 className="mb-4 text-xl font-bold">{copy.services}</h2>
                <ul className="mb-4 grid gap-3 sm:grid-cols-2">
                  {services.map((item) => (
                    <li key={item} className="flex gap-2 text-sm">
                      <Icon name="check" className="shrink-0 text-primary" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {(policy || mealNote) && (
              <section className={section}>
                <h2 className="mb-4 text-xl font-bold">{copy.policy}</h2>
                {policy && (
                  <p className="whitespace-pre-line text-sm leading-relaxed text-on-surface-variant">
                    {policy}
                  </p>
                )}
                {mealNote && (
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-on-surface-variant">
                    {mealNote}
                  </p>
                )}
              </section>
            )}
          </div>
          <aside className={`${section} space-y-5 lg:sticky lg:top-28`}>
            {product.rating > 0 && (
              <p className="flex items-center gap-2 font-bold text-primary">
                <Icon name="star-filled" size={20} />
                {product.rating.toFixed(1)}{" "}
                <span className="text-sm font-normal text-on-surface-variant">
                  {t.hotels.ratingAriaPrefix}
                </span>
              </p>
            )}
            <p className="text-2xl font-extrabold text-sale-price">
              {product.price == null
                ? t.common.requestQuote
                : formatMoney(product.price, locale)}
              {product.price != null && (
                <span className="ml-1 text-sm font-normal text-on-surface-variant">
                  {t.hotels.perNight}
                </span>
              )}
            </p>
            <a href="#hang-phong" className="public-primary-button w-full">
              {copy.rooms}
              <Icon name="arrow_forward" />
            </a>
            <p className="border-t border-border-subtle pt-4 text-sm leading-relaxed text-on-surface-variant">
              {copy.note}
            </p>
          </aside>
        </div>
        <section id="hang-phong" className="mt-8 scroll-mt-28 sm:mt-12">
          <h2 className="mb-5 text-2xl font-extrabold">{copy.rooms}</h2>
          <HotelRoomList
            product={product}
            rooms={rooms}
            locale={locale}
            draft={draft}
          />
        </section>
      </CatalogProvider>
    </PublicPage>
  );
}
