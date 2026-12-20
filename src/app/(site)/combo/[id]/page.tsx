import { notFound } from "next/navigation";
import { CatalogProvider } from "@/components/catalog/catalog-provider";
import { PublicPage } from "@/components/site/public-page";
import { Icon } from "@/components/ui/icon";
import { getPublicLocale } from "@/lib/catalog";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { getMessages } from "@/lib/i18n";
import { formatMoney } from "@/lib/i18n/format";
import { ProductBookButton } from "@/modules/travel/product-book-button";
import { getPublicDetail } from "@/modules/travel/public-detail";
import { bookingDraft } from "@/modules/travel/search";
import { serviceSearchHref } from "@/modules/travel/service-routes";
import { tourDetailCopy } from "@/modules/travel/tour-detail-copy";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

export async function generateMetadata({ params }: Props) {
  const product = await getPublicDetail(
    "combo",
    (await params).id,
    await getPublicLocale(),
  );
  return product
    ? { title: product.title, description: product.description.slice(0, 160) }
    : { robots: { index: false } };
}

export default async function ComboDetailPage({ params, searchParams }: Props) {
  const locale = await getPublicLocale();
  const product = await getPublicDetail("combo", (await params).id, locale);
  if (!product) notFound();
  const t = getMessages(locale);
  const copy = tourDetailCopy[locale];
  const features =
    product.collection_id === "home-collection-1"
      ? ["field-004", "field-005"].flatMap((key) => {
          const field = product.content?.[key];
          return field?.kind === "text" &&
            typeof field.value === "string" &&
            field.value.trim()
            ? [field.value.trim()]
            : [];
        })
      : [];
  return (
    <PublicPage
      title={product.title}
      parentBreadcrumb={{
        href: serviceSearchHref("combo"),
        label: t.footer.services.combos,
      }}
      className="[overflow-wrap:anywhere]"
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
            <section
              id="gioi-thieu"
              className="scroll-mt-28 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7"
            >
              <h2 className="mb-4 text-xl font-bold">{copy.overview}</h2>
              {features.length > 0 && (
                <ul className="mb-4 flex flex-wrap gap-3">
                  {features.map((value) => (
                    <li
                      key={value}
                      className="inline-flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 text-sm font-semibold"
                    >
                      <Icon name="edit_calendar" className="text-primary" />
                      {value}
                    </li>
                  ))}
                </ul>
              )}
              <p className="whitespace-pre-line leading-relaxed text-on-surface-variant">
                {product.description || product.title}
              </p>
            </section>
          </div>
          <aside className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7 lg:sticky lg:top-28">
            <p className="text-2xl font-extrabold text-sale-price">
              {product.price == null
                ? t.common.requestQuote
                : formatMoney(product.price, locale)}
            </p>
            <ProductBookButton
              product={product}
              initialValues={bookingDraft(await searchParams)}
            />
            <p className="border-t border-border-subtle pt-4 text-sm leading-relaxed text-on-surface-variant">
              {copy.priceNote}
            </p>
          </aside>
        </div>
      </CatalogProvider>
    </PublicPage>
  );
}
