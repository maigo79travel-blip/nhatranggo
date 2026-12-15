import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CatalogProvider } from "@/components/catalog/catalog-provider";
import { PublicPage } from "@/components/site/public-page";
import { Icon } from "@/components/ui/icon";
import { getPublicLocale } from "@/lib/catalog";
import { getMessages } from "@/lib/i18n";
import { formatMoney } from "@/lib/i18n/format";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { getTourDetail } from "@/modules/travel/tour-detail";
import { tourDetailCopy } from "@/modules/travel/tour-detail-copy";
import { TourBookButton } from "@/modules/travel/tour-book-button";

import { bookingDraft } from "@/modules/travel/search";
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await getTourDetail(
    (await params).id,
    await getPublicLocale(),
  );
  if (!detail) return { robots: { index: false, follow: false } };
  return {
    title: detail.product.title,
    description: detail.summary.slice(0, 160) || detail.product.title,
  };
}
export default async function TourDetailPage({ params, searchParams }: Props) {
  const draft = bookingDraft(await searchParams);
  const locale = await getPublicLocale();
  const detail = await getTourDetail((await params).id, locale);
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
    query: { type: "tour", productId: product.id, q: product.title },
  };
  const sectionClass =
    "rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7";
  return (
    <PublicPage
      className="[overflow-wrap:anywhere]"
      title={product.title}
      parentBreadcrumb={{ href: "/tour-hang-ngay", label: t.nav.tours }}
    >
      <CatalogProvider>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            {isPublicImageUrl(product.image) && (
              <img
                src={product.image}
                alt={product.title}
                fetchPriority="high"
                className="aspect-[16/9] w-full rounded-2xl object-cover"
              />
            )}
            <nav aria-label={copy.details} className="flex flex-wrap gap-2">
              {[
                ...(summary || duration || meeting
                  ? [["gioi-thieu", copy.overview]]
                  : []),
                ["lich-trinh", copy.itinerary],
                ...(included.length ? [["bao-gom", copy.included]] : []),
                ...(policy ? [["luu-y", copy.policy]] : []),
              ].map(([id, label]) => (
                <a
                  key={id}
                  href={`#${id}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-border-subtle bg-surface px-4 text-sm font-semibold text-primary hover:bg-surface-muted"
                >
                  {label}
                </a>
              ))}
              <a
                href="#dat-tour"
                className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-on-primary"
              >
                {t.home.bookTour}
              </a>
            </nav>
            {(summary || duration || meeting) && (
              <section
                id="gioi-thieu"
                className={`${sectionClass} scroll-mt-28`}
              >
                <h2 className="mb-4 text-xl font-bold">{copy.overview}</h2>
                {summary && (
                  <p className="whitespace-pre-line text-base leading-relaxed text-on-surface-variant">
                    {summary}
                  </p>
                )}
                {(duration || meeting) && (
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
            <section id="lich-trinh" className={`${sectionClass} scroll-mt-28`}>
              <h2 className="mb-6 text-xl font-bold">{copy.itinerary}</h2>
              {itinerary.length ? (
                <ol className="space-y-6">
                  {itinerary.map((stop, index) => {
                    const [title, ...body] = stop.split("\n");
                    return (
                      <li key={index} className="relative flex gap-4">
                        <span
                          aria-hidden="true"
                          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary font-bold text-on-primary"
                        >
                          {index + 1}
                        </span>
                        <div className="min-w-0 border-l border-border-subtle pl-4 pb-2">
                          <h3 className="font-bold leading-relaxed">{title}</h3>
                          {body.length > 0 && (
                            <p className="mt-2 whitespace-pre-line leading-relaxed text-on-surface-variant">
                              {body.join("\n")}
                            </p>
                          )}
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
            {(included.length > 0 || excluded.length > 0) && (
              <section
                id="bao-gom"
                className={`${sectionClass} grid gap-6 scroll-mt-28 sm:grid-cols-2`}
              >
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
            )}
            {policy && (
              <section id="luu-y" className={`${sectionClass} scroll-mt-28`}>
                <h2 className="mb-4 text-xl font-bold">{copy.policy}</h2>
                <p className="whitespace-pre-line leading-relaxed text-on-surface-variant">
                  {policy}
                </p>
              </section>
            )}
          </div>
          <aside
            id="dat-tour"
            className={`${sectionClass} space-y-5 scroll-mt-28 lg:sticky lg:top-28`}
          >
            {product.location && (
              <p className="flex items-center gap-2 text-sm text-on-surface-variant">
                <Icon name="location_on" className="shrink-0 text-primary" />
                {product.location}
              </p>
            )}
            <div className="text-2xl font-extrabold text-sale-price">
              {product.price == null ? (
                t.common.requestQuote
              ) : (
                <>
                  {formatMoney(product.price, locale)}
                  <span className="ml-1 text-sm font-normal text-on-surface-variant">
                    {t.tours.perGuest}
                  </span>
                </>
              )}
            </div>
            <TourBookButton product={product} initialValues={draft} />
            <Link
              href={requestHref}
              className="public-contact-link w-full justify-center"
            >
              {copy.request}
            </Link>
            <p className="border-t border-border-subtle pt-4 text-sm leading-relaxed text-on-surface-variant">
              {copy.priceNote}
            </p>
          </aside>
        </div>
      </CatalogProvider>
    </PublicPage>
  );
}
