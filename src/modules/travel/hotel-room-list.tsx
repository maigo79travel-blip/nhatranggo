import { partyText } from "./party-text";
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
import { hotelDetailHref, roomDetailHref } from "./product-detail-href";
import type { BookingDraft } from "./search";

import { roomSummary } from "./room-summary";
function RoomFacts({
  room,
  guestUnit,
}: {
  room: PublicHotelRoom;
  guestUnit: string;
}) {
  const { area, beds, benefit, excerpt } = roomSummary(room.description);
  const item = "inline-flex items-center gap-1.5";
  const bedLabel = beds?.replace(
    /(\d+) giường (King|Queen) (hoặc|và) (\d+) giường đơn/i,
    (_, count: string, type: string, join: string, single: string) =>
      count +
      " " +
      type +
      (join.toLowerCase() === "hoặc" ? " / " : " + ") +
      single +
      " đơn",
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium leading-5 xl:gap-x-3">
        {area && (
          <span className={item}>
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M7 12V7h5m0 10h5v-5M7 7l3 3m7 7-3-3" />
            </svg>
            {area}
          </span>
        )}
        {beds && (
          <span className={item} title={beds}>
            <Icon name="bed" size={19} />
            {bedLabel}
          </span>
        )}
        <span className={item}>
          <svg
            aria-hidden="true"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <circle cx="12" cy="7" r="4" />
            <path d="M4 21v-1a8 6 0 0 1 16 0v1Z" />
          </svg>
          {room.capacity} {guestUnit}
        </span>
      </div>
      {benefit && (
        <p className="flex items-start gap-1.5 text-sm font-bold leading-5 text-green-700">
          <Icon name="check" size={20} />
          {benefit}
        </p>
      )}
      {excerpt && (
        <p className="line-clamp-2 text-sm leading-5 text-on-surface-variant">
          {excerpt}
        </p>
      )}
    </>
  );
}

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
  const count = draft.roomCount ?? 1,
    guests = draft.guests ?? 2;
  const fits = (r: PublicHotelRoom, n: number) =>
    r.available && (r.remaining ?? Infinity) >= n && guests <= r.capacity * n;
  const ordered = [...rooms].sort(
    (a, b) => Number(fits(b, count)) - Number(fits(a, count)),
  );
  const suggested = rooms
    .map((r) => Math.ceil(guests / r.capacity))
    .filter(
      (n, i) =>
        n > count &&
        n <= guests - (draft.childAges?.split(",").length ?? 0) &&
        fits(rooms[i], n),
    )
    .sort((a, b) => a - b)[0];
  const nights =
    draft.date && draft.returnDate
      ? (Date.parse(draft.returnDate) - Date.parse(draft.date)) / 86400000
      : 0;
  const action =
    "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-bold text-on-primary hover:bg-brand-deep";
  if (!rooms.length)
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle p-5">
        <p className="min-w-0 max-w-2xl flex-1 basis-72 leading-relaxed text-on-surface-variant">
          {copy.noRooms}
        </p>
        <div className="w-full space-y-3 sm:max-w-xs">
          {product.price != null && (
            <div className="text-center font-extrabold text-xl">
              {formatMoney(product.price, locale)}{" "}
              <span className="text-sm font-medium text-on-surface-variant">
                {t.hotels.perNight}
              </span>
            </div>
          )}
          <ProductBookButton
            className={action}
            product={product}
            initialValues={draft}
            label={copy.request}
          />
        </div>
      </div>
    );
  return (
    <div className="grid gap-4">
      {!ordered.some((r) => fits(r, count)) && (
        <p role="status" className="rounded-xl bg-surface-tinted p-4">
          {partyText[locale].insufficient} · {guests} {t.hotels.guestUnit}{" "}
          {suggested && (
            <a
              className="font-bold text-primary underline"
              href={
                hotelDetailHref(product.id, {
                  ...draft,
                  roomCount: suggested,
                }) + "#hang-phong"
              }
            >
              {partyText[locale].tryRooms} {suggested}{" "}
              {partyText[locale].roomUnit}
            </a>
          )}
        </p>
      )}
      {ordered.map((room) => {
        const href = roomDetailHref(product.id, room.id, draft);
        const exceedsCapacity = guests > room.capacity * count;
        return (
          <article
            key={room.id}
            data-room-id={room.id}
            className="relative grid min-w-0 grid-cols-1 gap-4 rounded-2xl border border-border-default bg-surface p-3 transition-colors hover:border-primary sm:grid-cols-[36%_minmax(0,1fr)] lg:grid-cols-[35%_minmax(0,1fr)_27%] lg:gap-5"
          >
            <div className="relative overflow-hidden rounded-xl sm:min-h-36 xl:min-h-40">
              {isPublicImageUrl(room.image) ? (
                <img
                  src={room.image}
                  alt={room.title}
                  loading="lazy"
                  className="aspect-[2/1] w-full rounded-xl object-cover sm:h-full sm:min-h-36 sm:aspect-auto sm:absolute sm:inset-0"
                />
              ) : (
                <div className="flex h-full min-h-36 flex-col items-center justify-center gap-3 rounded-xl bg-surface-muted p-4 text-center text-sm text-on-surface-variant">
                  <Icon name="bed" size={32} />
                  {copy.noPhoto}
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start justify-center gap-2 px-1 sm:px-0 lg:justify-between lg:py-2">
              <h3 className="text-xl font-extrabold">
                <DetailCardLink href={href}>{room.title}</DetailCardLink>
              </h3>
              <RoomFacts
                room={room}
                guestUnit={locale === "vi" ? "khách" : t.hotels.guestUnit}
              />
              <span
                aria-hidden
                className="mt-1 inline-flex items-center lg:mb-1 gap-1 font-bold text-primary underline underline-offset-4"
              >
                {copy.viewRoom}
                <Icon name="chevron_right" />
              </span>
            </div>
            <div className="flex min-w-0 flex-col justify-between gap-4 border-t border-border-default pt-3 sm:col-span-2 sm:flex-row sm:items-center sm:[&>button]:w-auto lg:col-span-1 lg:my-2 lg:flex-col lg:items-stretch lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0 xl:pl-7">
              <div className="space-y-1">
                <div className="text-xl font-extrabold xl:text-2xl">
                  {room.price == null ? (
                    t.common.requestQuote
                  ) : (
                    <>
                      {formatMoney(room.price, locale)}{" "}
                      <span className="text-sm font-medium text-on-surface-variant">
                        {t.hotels.perNight}
                      </span>
                    </>
                  )}
                </div>
                {room.price != null &&
                  nights > 0 &&
                  room.available &&
                  (room.remaining ?? Infinity) >= count &&
                  !exceedsCapacity && (
                    <p className="text-sm text-on-surface-variant">
                      {count > 1 &&
                        count + " " + partyText[locale].roomUnit + " × "}
                      {nights}{" "}
                      {locale === "en" && nights === 1 ? "night" : copy.nights}{" "}
                      · {formatMoney(room.price * nights * count, locale)}
                    </p>
                  )}
              </div>
              {!room.available || (room.remaining ?? Infinity) < count ? (
                <p className="text-sm font-bold text-error">
                  {copy.unavailable}
                </p>
              ) : exceedsCapacity ? (
                <p className="text-sm font-semibold text-error">
                  {t.transfers.maxGuestsTemplate.replace(
                    "{n}",
                    String(room.capacity * count),
                  )}
                </p>
              ) : (
                <ProductBookButton
                  product={
                    room.price == null
                      ? {
                          ...product,
                          price: null,
                          title: product.title + " · " + room.title,
                        }
                      : product
                  }
                  initialValues={{ ...draft, roomId: room.id }}
                  className={action}
                  label={room.price == null ? copy.request : copy.reserve}
                />
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
