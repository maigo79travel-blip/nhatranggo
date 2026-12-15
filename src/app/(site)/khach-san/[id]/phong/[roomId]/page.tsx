import Link from "next/link";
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
import { hotelDetailHref } from "@/modules/travel/product-detail-href";
import { ProductBookButton } from "@/modules/travel/product-book-button";
import { bookingDraft } from "@/modules/travel/search";

type Props = {
  params: Promise<{ id: string; roomId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id, roomId } = await params;
  const detail = await getHotelDetail(id, await getPublicLocale());
  const room = detail?.rooms.find((room) => room.id === roomId);
  return room
    ? {
        title: `${room.title} | ${detail!.product.title}`,
        description: room.description.slice(0, 160) || room.title,
      }
    : { robots: { index: false, follow: false } };
}
export default async function HotelRoomPage({ params, searchParams }: Props) {
  const { id, roomId } = await params;
  const locale = await getPublicLocale();
  const detail = await getHotelDetail(id, locale);
  const room = detail?.rooms.find((room) => room.id === roomId);
  if (!detail || !room) notFound();
  const { product } = detail;
  const draft = bookingDraft(await searchParams);
  const copy = hotelDetailCopy[locale];
  const t = getMessages(locale);
  return (
    <PublicPage
      className="[overflow-wrap:anywhere]"
      title={room.title}
      parentBreadcrumb={{
        href: hotelDetailHref(product.id, draft),
        label: product.title,
      }}
    >
      <CatalogProvider>
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="min-w-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface">
            {isPublicImageUrl(room.image) ? (
              <img
                src={room.image}
                alt={room.title}
                fetchPriority="high"
                className="aspect-[16/9] w-full object-cover"
              />
            ) : (
              <div className="flex min-h-48 flex-col items-center justify-center gap-3 bg-surface-muted p-6 text-center text-on-surface-variant">
                <Icon name="bed" size={36} />
                {copy.noPhoto}
              </div>
            )}
            <div className="space-y-5 p-5 sm:p-7">
              <h2 className="text-xl font-bold">{copy.details}</h2>
              <p className="flex items-center gap-2 text-sm">
                <Icon name="group" className="text-primary" />
                {copy.capacity}: {room.capacity} {t.hotels.guestUnit}
              </p>
              <p className="whitespace-pre-line leading-relaxed text-on-surface-variant">
                {room.description || copy.noDescription}
              </p>
              <Link
                href={`${hotelDetailHref(product.id, draft)}#hang-phong`}
                className="public-contact-link"
              >
                {copy.back}
                <Icon name="arrow_forward" />
              </Link>
            </div>
          </section>
          <aside className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7 lg:sticky lg:top-28">
            <p className="font-semibold">{product.title}</p>
            <p className="text-2xl font-extrabold text-sale-price">
              {room.price == null
                ? t.common.requestQuote
                : formatMoney(room.price, locale)}
              {room.price != null && (
                <span className="ml-1 text-sm font-normal text-on-surface-variant">
                  {t.hotels.perNight}
                </span>
              )}
            </p>
            <ProductBookButton
              product={
                room.price == null
                  ? {
                      ...product,
                      price: null,
                      title: `${product.title} · ${room.title}`,
                    }
                  : product
              }
              initialValues={{ ...draft, roomId: room.id }}
              label={room.price == null ? copy.request : copy.book}
            />
            <p className="border-t border-border-subtle pt-4 text-sm leading-relaxed text-on-surface-variant">
              {copy.note}
            </p>
          </aside>
        </div>
      </CatalogProvider>
    </PublicPage>
  );
}
