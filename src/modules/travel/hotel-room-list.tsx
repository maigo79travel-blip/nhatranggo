import { DetailCardLink } from "@/components/catalog/detail-card-link";
import { Icon } from "@/components/ui/icon";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { formatMoney } from "@/lib/i18n/format";
import { getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/locale";
import type { Product } from "@/lib/types";
import { hotelDetailCopy } from "./hotel-detail-copy";
import type { PublicHotelRoom } from "./hotel-detail";
import { ProductBookButton } from "./product-book-button";
import { roomDetailHref } from "./product-detail-href";
import type { BookingDraft } from "./search";

export function HotelRoomList({
  product,
  rooms,
  locale,
  draft,
}: {
  product: Product;
  rooms: PublicHotelRoom[];
  locale: Locale;
  draft: BookingDraft;
}) {
  const t = getMessages(locale);
  const copy = hotelDetailCopy[locale];
  if (!rooms.length)
    return (
      <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-7">
        <p className="leading-relaxed text-on-surface-variant">
          {copy.noRooms}
        </p>
        <div className="max-w-sm">
          <ProductBookButton
            product={product}
            initialValues={draft}
            label={copy.request}
          />
        </div>
      </div>
    );
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {rooms.map((room) => (
        <article
          key={room.id}
          data-room-id={room.id}
          className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface"
        >
          {isPublicImageUrl(room.image) ? (
            <img
              src={room.image}
              alt={room.title}
              loading="lazy"
              className="aspect-[16/10] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[16/10] flex-col items-center justify-center gap-3 bg-surface-muted p-4 text-center text-sm text-on-surface-variant">
              <Icon name="bed" size={32} />
              {copy.noPhoto}
            </div>
          )}
          <div className="flex flex-1 flex-col gap-4 p-5">
            <h3 className="text-lg font-bold">
              <DetailCardLink href={roomDetailHref(product.id, room.id, draft)}>
                {room.title}
              </DetailCardLink>
            </h3>
            <p className="flex items-center gap-2 text-sm text-on-surface-variant">
              <Icon name="group" size={20} />
              {t.booking.maxGuests} {room.capacity} {t.hotels.guestUnit}
            </p>
            {room.description && (
              <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-on-surface-variant">
                {room.description}
              </p>
            )}
            <div className="mt-auto space-y-4">
              <p className="text-xl font-extrabold text-sale-price">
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
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
