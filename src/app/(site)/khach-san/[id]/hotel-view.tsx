import { Related } from "@/modules/travel/related";
import "../hotels.css";
import { ProductGallery } from "@/modules/travel/product-gallery";
import { confirmedPolicies } from "@/modules/travel/hotel-display-details";
import { AmenityIcon } from "@/modules/travel/amenity-icon";
import { notFound } from "next/navigation";
import { CatalogProvider } from "@/components/catalog/catalog-provider";
import Link from "next/link";
import {
  HotelActions,
  HotelSections,
  StayEditor,
} from "@/modules/travel/hotel-detail-controls";
import { Icon } from "@/components/ui/icon";
import { getPublicLocale } from "@/lib/catalog";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { getMessages } from "@/lib/i18n";

import { getHotelDetail } from "@/modules/travel/hotel-detail";
import { hotelDetailCopy } from "@/modules/travel/hotel-detail-copy";
import {
  hotelDisplayDetails,
  hotelServicesField,
} from "@/modules/travel/hotel-display-details";
import { HotelRoomList } from "@/modules/travel/hotel-room-list";
import { bookingDraft } from "@/modules/travel/search";

export async function HotelView({
  id,
  query,
}: {
  id: string;
  query: Record<string, string | undefined>;
}) {
  const locale = await getPublicLocale();
  const draft = bookingDraft(query);
  if (draft.returnDate && draft.date === draft.returnDate)
    delete draft.returnDate;
  const detail = await getHotelDetail(id, locale, draft.date, draft.returnDate);
  if (!detail) notFound();
  const { product, rooms } = detail;

  const copy = hotelDetailCopy[locale];
  const t = getMessages(locale);
  const {
    amenities,
    policy,
    mealNote,
    starLabel,
    stars,
    gallery,
    reviewSummary,
  } = hotelDisplayDetails(product);
  const policies = confirmedPolicies(product).map(
    (key) => t.hotels.policyOptions[key],
  );
  const reviews = product.content?.["hotel-reviews"]?.value;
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
  const photos = Array.from(
    new Set(
      [product.image, ...gallery, ...rooms.map((room) => room.image)].filter(
        isPublicImageUrl,
      ),
    ),
  );
  const links: [string, string][] = [
    ["gioi-thieu", copy.intro],
    ["hang-phong", copy.roomTab],
    ["danh-gia", t.serviceSearch.ratingLabel],
  ];
  const heading =
    "text-xl font-extrabold tracking-tight sm:text-2xl lg:text-[28px]";
  return (
    <main className="public-page !bg-surface [overflow-wrap:anywhere]">
      <div className="public-container mx-auto max-w-[1440px] pb-16 pt-4">
        <nav aria-label={t.nav.breadcrumbLabel} className="public-breadcrumb">
          <Link href="/">{t.nav.home}</Link>
          <Icon name="chevron_right" />
          <Link href="/khach-san">{t.nav.hotels}</Link>
          <Icon name="chevron_right" />
          <span aria-current="page">{product.title}</span>
        </nav>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0 flex-1 basis-[65%]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <h1 className="text-[clamp(26px,3vw,40px)] font-extrabold leading-tight tracking-tight">
                {product.title}
              </h1>
              {Number.isInteger(stars) ? (
                <span
                  role="img"
                  aria-label={starLabel}
                  className="inline-flex gap-0.5 text-promo-highlight"
                >
                  {Array.from({ length: stars }, (_, i) => (
                    <Icon key={i} name="star-filled" size={21} />
                  ))}
                </span>
              ) : (
                starLabel && (
                  <span className="text-sm font-bold text-primary">
                    {starLabel}
                  </span>
                )
              )}
            </div>
            {product.location && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="flex items-start gap-2">
                  <Icon name="location_on" className="shrink-0" size={19} />
                  {product.location}
                </span>
                <a
                  className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                  href={
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(product.title + ", " + product.location)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  {copy.map}
                  <Icon name="open_in_new" />
                </a>
              </div>
            )}
          </div>
          <HotelActions id={product.id} title={product.title} />
        </div>
        <ProductGallery photos={photos} title={product.title} />
        <HotelSections links={links} />
        <section id="gioi-thieu" className="scroll-mt-28 pt-7">
          <h2 className={heading}>{copy.overview}</h2>
          {product.description && (
            <p className="mt-3 max-w-[90ch] whitespace-pre-line leading-relaxed text-on-surface-variant">
              {product.description}
            </p>
          )}
          {services.length > 0 && (
            <ul
              id="dich-vu"
              aria-label={copy.services}
              className="mt-5 flex scroll-mt-28 flex-wrap justify-center gap-x-3 gap-y-5 sm:justify-start"
            >
              {services.map((item) => (
                <li
                  key={item}
                  className="flex w-[46%] flex-col items-center gap-2 text-center text-sm font-medium sm:w-[31%] lg:w-[19%]"
                >
                  <AmenityIcon
                    text={item}
                    icon={
                      product.amenity_items?.find((a) => a.title === item)?.icon
                    }
                  />
                  {item}
                </li>
              ))}
            </ul>
          )}
          {(policy || mealNote || policies.length > 0) && (
            <details
              id="chinh-sach"
              className="mt-5 scroll-mt-28 space-y-3 text-sm"
            >
              <summary className="cursor-pointer py-2 font-semibold text-primary">
                {copy.policy}
              </summary>
              {[policy, mealNote, ...policies]
                .filter(Boolean)
                .map((value, i) => (
                  <p
                    key={i}
                    className="whitespace-pre-line leading-relaxed text-on-surface-variant"
                  >
                    {value}
                  </p>
                ))}
            </details>
          )}
        </section>
        <CatalogProvider>
          <section id="hang-phong" className="mt-8 scroll-mt-28">
            <h2 className={heading + " mb-4"}>{copy.choose}</h2>
            <StayEditor
              key={JSON.stringify(draft)}
              draft={draft}
              id={product.id}
            />
            <HotelRoomList
              product={product}
              rooms={rooms}
              locale={locale}
              draft={draft}
            />
          </section>
        </CatalogProvider>
        <section
          id="danh-gia"
          className="mt-8 scroll-mt-28 border-t border-border-subtle pt-6"
        >
          <h2 className={heading}>{t.serviceSearch.ratingLabel}</h2>
          {product.rating > 0 ? (
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-surface-tinted p-5">
              <strong className="rounded-xl bg-primary px-4 py-3 text-3xl font-extrabold text-on-primary">
                {product.rating.toFixed(1)}
                <span className="text-base font-medium"> / 5</span>
              </strong>
              <div>
                <p className="font-bold">{t.hotels.ratingAriaPrefix}</p>
                {reviewSummary && (
                  <p className="mt-1 text-sm text-on-surface-variant">
                    {reviewSummary}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="mt-3 text-on-surface-variant">{copy.noRatings}</p>
          )}
          {typeof reviews === "string" && reviews.trim() && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {reviews
                .trim()
                .split(/\n\s*\n/)
                .map((v, i) => (
                  <blockquote
                    key={i}
                    className="whitespace-pre-line rounded-xl border border-border-subtle p-4"
                  >
                    {v}
                  </blockquote>
                ))}
            </div>
          )}
        </section>
        <Related product={product} locale={locale} />
        <a className="mobile-book" href="#hang-phong">
          {copy.choose}
        </a>
      </div>
    </main>
  );
}
