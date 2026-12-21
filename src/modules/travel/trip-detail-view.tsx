import { hasRating, reviewSource } from "@/modules/travel/trip-rating";
import { Related } from "./related";
import { HotelActions } from "./hotel-detail-controls";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGallery } from "@/modules/travel/product-gallery";
import { serviceSearchHref } from "./service-routes";
import { CatalogProvider } from "@/components/catalog/catalog-provider";
import { PublicPage } from "@/components/site/public-page";
import { Icon } from "@/components/ui/icon";
import { getPublicLocale } from "@/lib/catalog";
import { getMessages } from "@/lib/i18n";
import { listBookableTourDepartures } from "@/modules/travel/tour-availability";
import { vietnamToday } from "@/modules/travel/search";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { getTourDetail } from "@/modules/travel/tour-detail";
import { tourDetailCopy } from "@/modules/travel/tour-detail-copy";
import {
  TourBookButton,
  TourSections,
} from "@/modules/travel/tour-book-button";

import { bookingDraft } from "@/modules/travel/search";

export async function TripDetailView({
  id,
  query,
  type,
}: {
  id: string;
  query: Record<string, string | undefined>;
  type: "tour" | "combo";
}) {
  const combo = type === "combo";
  const draft = bookingDraft(query);
  const locale = await getPublicLocale();
  const detail = await getTourDetail(id, locale, type);
  if (!detail) notFound();
  const {
    product,
    summary,
    duration,
    meeting,
    itinerary,
    included,
    excluded,
    policy,
  } = detail;
  const copy = tourDetailCopy[locale];
  const t = getMessages(locale);
  const requestHref = {
    pathname: "/yeu-cau",
    query: { type, productId: product.id, q: product.title },
  };
  const sectionClass = "border-b border-border-subtle pb-6";
  const departures = combo
    ? []
    : await listBookableTourDepartures(product.id, vietnamToday());
  const images = Array.from(
    new Set([product.image, ...detail.photos].filter(isPublicImageUrl)),
  );
  return (
    <PublicPage
      className="[overflow-wrap:anywhere] [&_.public-container]:mx-auto [&_.public-container]:max-w-[1440px] !bg-surface [&_.public-page-hero]:!bg-none [&_.public-page-hero]:!border-0 [&_.public-page-hero]:!pb-2 [&_.public-page-body]:!pt-0 [&_.public-breadcrumb]:!mb-2"
      title={product.title}
      parentBreadcrumb={{
        href: serviceSearchHref(type),
        label: combo ? t.footer.services.combos : t.nav.tours,
      }}
    >
      <CatalogProvider>
        <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium">
          {hasRating(product) && (
            <span className="flex items-center gap-2 font-bold">
              <Icon name="star-filled" className="text-primary" />
              {product.rating} {reviewSource(product)}
            </span>
          )}
          {duration && (
            <span className="flex items-center gap-2">
              <Icon name="schedule" className="text-primary" />
              {duration}
            </span>
          )}
          {detail.frequency && (
            <span className="flex items-center gap-2">
              <Icon name="event_available" className="text-primary" />
              {detail.frequency}
            </span>
          )}
          {product.location && (
            <span className="flex items-center gap-2">
              <Icon name="location_on" className="text-primary" />
              {product.location}
            </span>
          )}
          <div className="sm:ml-auto">
            <HotelActions id={id} title={product.title} type={type} />
          </div>
        </div>
        <ProductGallery title={product.title} photos={images} />
        <div className="mt-3 grid items-start gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(340px,1fr)]">
          <div className="min-w-0 space-y-6">
            <TourSections
              combo={combo}
              label={combo ? t.footer.services.combos : copy.details}
              links={[
                ...(combo || summary || duration || meeting
                  ? [["gioi-thieu", copy.overview]]
                  : []),
                ...(!combo || itinerary.length
                  ? [["lich-trinh", copy.itinerary]]
                  : []),
                ["bao-gom", copy.included],
                ...(policy ? [["luu-y", copy.policy]] : []),
              ]}
            >
              {(combo || summary || duration || meeting) && (
                <section
                  id="gioi-thieu"
                  className={`${sectionClass} scroll-mt-28`}
                >
                  <h2 className="mb-4 text-xl font-bold">
                    {combo ? t.footer.services.combos : copy.overview}
                  </h2>
                  {combo && summary.includes(" + ") ? (
                    <ul className="space-y-3">
                      {summary.split(" + ").map((item, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-3 leading-relaxed"
                        >
                          <Icon
                            name="check_circle"
                            className="mt-1 shrink-0 text-primary"
                          />
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    summary && (
                      <p className="whitespace-pre-line text-base leading-relaxed text-on-surface-variant">
                        {summary}
                      </p>
                    )
                  )}
                  {((duration && !combo) || meeting) && (
                    <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                      {[
                        [copy.duration, duration],
                        [copy.meeting, meeting],
                      ]
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                          <div
                            key={label}
                            className="rounded-xl bg-surface-muted p-4"
                          >
                            <dt className="mb-1 text-sm text-on-surface-variant">
                              {label}
                            </dt>
                            <dd className="whitespace-pre-line font-semibold">
                              {value}
                            </dd>
                          </div>
                        ))}
                    </dl>
                  )}
                </section>
              )}
              {(!combo || itinerary.length > 0) && (
                <section
                  id="lich-trinh"
                  className={`${sectionClass} scroll-mt-28`}
                >
                  <h2 className="mb-2 text-2xl font-extrabold">
                    {copy.itinerary}
                  </h2>
                  {summary && (
                    <p className="mb-5 leading-relaxed text-on-surface-variant">
                      {summary}
                    </p>
                  )}
                  {itinerary.length ? (
                    <ol className="relative space-y-6 before:absolute before:bottom-3 before:left-[5px] before:top-2 before:border-l before:border-dashed before:border-primary/50">
                      {itinerary.map((stop, index) => {
                        const [title, ...body] = stop.split("\n");
                        const time = title.match(
                          /^(\d{1,2}[:h]\d{2})\s*[-–—:]?\s*(.+)$/,
                        );
                        return (
                          <li
                            key={index}
                            className="relative grid grid-cols-[auto_1fr] items-start gap-3 pl-5 before:absolute before:left-0 before:top-2 before:h-3 before:w-3 before:rounded-full before:border-[3px] before:border-primary before:bg-surface sm:gap-5"
                          >
                            <span className="rounded-lg bg-surface-brand px-2 py-1 text-sm font-extrabold text-primary">
                              {time?.[1] ?? index + 1}
                            </span>
                            <div
                              className={
                                detail.photos[index]
                                  ? "grid gap-3 sm:grid-cols-[36%_1fr]"
                                  : ""
                              }
                            >
                              {detail.photos[index] && (
                                <img
                                  src={detail.photos[index]}
                                  alt=""
                                  loading="lazy"
                                  className="aspect-[2.15] w-full rounded-xl object-cover"
                                />
                              )}
                              <div>
                                <h3 className="font-extrabold leading-relaxed">
                                  {time?.[2] ?? title}
                                </h3>
                                {body.length > 0 && (
                                  <p className="mt-2 whitespace-pre-line leading-relaxed text-on-surface-variant">
                                    {body.join("\n")}
                                  </p>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <div className="space-y-4">
                      <p className="leading-relaxed text-on-surface-variant">
                        {copy.missing}
                      </p>
                      <Link href={requestHref} className="public-contact-link">
                        {copy.request}
                        <Icon name="arrow_forward" />
                      </Link>
                    </div>
                  )}
                </section>
              )}
              {
                <section
                  id="bao-gom"
                  className={`${sectionClass} grid gap-6 scroll-mt-28 sm:grid-cols-2`}
                >
                  {(!included.length || !excluded.length) && (
                    <p className="sm:col-span-2 text-on-surface-variant">
                      {locale === "vi"
                        ? "Một số chi phí chưa có thông tin. Vui lòng xác nhận các khoản bao gồm và phụ thu trước khi đặt."
                        : copy.priceNote}{" "}
                      <Link
                        className="font-semibold text-primary underline"
                        href={requestHref}
                      >
                        {t.common.contact}
                      </Link>
                    </p>
                  )}
                  {[
                    [copy.included, included],
                    [copy.excluded, excluded],
                  ].map(
                    ([label, items]) =>
                      typeof label === "string" &&
                      Array.isArray(items) &&
                      items.length > 0 && (
                        <div key={label}>
                          <h2 className="mb-4 text-xl font-bold">{label}</h2>
                          <ul className="space-y-3">
                            {items.map((item) => (
                              <li
                                key={item}
                                className="flex gap-2 leading-relaxed"
                              >
                                <Icon
                                  name={
                                    label === copy.included
                                      ? "check_circle"
                                      : "info"
                                  }
                                  className="mt-0.5 shrink-0 text-primary"
                                />
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ),
                  )}
                </section>
              }
              {policy && (
                <section id="luu-y" className={`${sectionClass} scroll-mt-28`}>
                  <h2 className="mb-4 text-xl font-bold">{copy.policy}</h2>
                  <p className="whitespace-pre-line leading-relaxed text-on-surface-variant">
                    {policy}
                  </p>
                </section>
              )}
            </TourSections>
          </div>
          <aside
            id={combo ? "dat-combo" : "dat-tour"}
            className={`rounded-2xl border border-border-subtle bg-surface p-5 shadow-md space-y-5 scroll-mt-28 lg:sticky lg:top-28`}
          >
            <TourBookButton
              product={product}
              initialValues={draft}
              scheduled={detail.scheduled}
              departures={departures}
            />
            {!combo && (
              <Link
                href={requestHref}
                className="public-contact-link w-full justify-center"
              >
                {copy.request}
              </Link>
            )}
            <p className="border-t border-border-subtle pt-4 text-sm leading-relaxed text-on-surface-variant">
              {copy.priceNote}
            </p>
          </aside>
        </div>
        <Related product={product} locale={locale} />
      </CatalogProvider>
    </PublicPage>
  );
}
