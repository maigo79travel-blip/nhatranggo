"use client";
import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { useSiteData, useT } from "@/components/content";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { formatMoney, intlLocaleFor } from "@/lib/i18n/format";
import type { Product } from "@/lib/types";
import type { PublicHotelRoom } from "./hotel-detail";
import type { BookingDraft } from "./search";
import { hotelDetailCopy } from "./hotel-detail-copy";
import { roomSummary } from "./room-summary";
import { amenityLabels } from "./amenities";
import { AmenityIcon } from "./amenity-icon";
import { StayEditor } from "./hotel-detail-controls";
import { ProductBookButton } from "./product-book-button";

const labels = {
  vi: [
    "Thông tin phòng",
    "Tiện nghi trong phòng",
    "Quy định lưu trú",
    "Kỳ lưu trú",
    "1 phòng",
    "Tổng dự kiến",
    "Nhân viên sẽ xác nhận phòng trống và giá.",
  ],
  en: [
    "Room information",
    "Room amenities",
    "Stay policies",
    "Your stay",
    "1 room",
    "Estimated total",
    "Staff will confirm availability and rates.",
  ],
  ko: [
    "객실 정보",
    "객실 편의시설",
    "숙박 규정",
    "숙박 일정",
    "객실 1개",
    "예상 합계",
    "직원이 객실과 요금을 확인해 드립니다.",
  ],
  zh: [
    "客房信息",
    "客房设施",
    "入住须知",
    "入住安排",
    "1 间房",
    "预计总价",
    "工作人员将确认房态和价格。",
  ],
  ru: [
    "О номере",
    "Удобства в номере",
    "Правила проживания",
    "Ваше пребывание",
    "1 номер",
    "Итого",
    "Сотрудник подтвердит наличие и цену.",
  ],
};
const heading = "text-xl font-extrabold tracking-tight xl:text-2xl";
const row = "flex items-center gap-3";
const round =
  "grid size-10 shrink-0 place-items-center rounded-full bg-white text-on-surface shadow-md hover:bg-surface-tinted focus-visible:ring-2 focus-visible:ring-primary";
const lines = (value: string) =>
  value
    .split("\n")
    .map((v) => v.trim())
    .filter(Boolean);

function RoomPhotos({ room }: { room: PublicHotelRoom }) {
  const t = useT();
  const { locale } = useSiteData();
  const photos = Array.from(
    new Set([room.image, ...lines(room.gallery)].filter(isPublicImageUrl)),
  );
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  function select(i: number) {
    const next = (i + photos.length) % photos.length;
    setIndex(next);
    const node = strip.current?.children[next] as HTMLElement | undefined;
    if (node && strip.current)
      strip.current.scrollLeft =
        node.offsetLeft - (strip.current.clientWidth - node.clientWidth) / 2;
  }
  if (!photos.length)
    return (
      <div className="grid aspect-video place-items-center rounded-2xl bg-surface-muted text-on-surface-variant">
        {hotelDetailCopy[locale].noPhoto}
      </div>
    );
  return (
    <div
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") select(index + 1);
        if (event.key === "ArrowLeft") select(index - 1);
      }}
    >
      <div className="relative overflow-hidden rounded-2xl bg-surface-muted">
        <img
          className="room-photo aspect-[1.82] w-full object-cover"
          src={photos[index]}
          alt={room.title + " · " + (index + 1)}
          fetchPriority="high"
        />
        {photos.length > 1 && (
          <>
            <button
              className={round + " absolute left-3 top-1/2 -translate-y-1/2"}
              aria-label={t.common.prevPage}
              onClick={() => select(index - 1)}
            >
              <Icon name="chevron_left" size={24} />
            </button>
            <button
              className={round + " absolute right-3 top-1/2 -translate-y-1/2"}
              aria-label={t.common.nextPage}
              onClick={() => select(index + 1)}
            >
              <Icon name="chevron_right" size={24} />
            </button>
            <span
              aria-live="polite"
              className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-1 text-sm font-semibold text-white"
            >
              {index + 1}/{photos.length}
            </span>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div
          ref={strip}
          className="relative mt-3 flex gap-2 overflow-x-auto [scrollbar-width:none]"
        >
          {photos.map((src, i) => (
            <button
              key={src}
              aria-pressed={index === i}
              onClick={() => select(i)}
              className="room-thumb aspect-[1.33] w-[calc((100%-1.5rem)/4)] shrink-0 overflow-hidden rounded-xl border-2 border-transparent aria-pressed:border-primary aria-pressed:p-0.5"
            >
              <img
                src={src}
                alt={room.title + " · " + (i + 1)}
                className="h-full w-full rounded-[9px] object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function RoomDetails({
  room,
  product,
  draft,
  policy,
  mealNote,
}: {
  room: PublicHotelRoom;
  product: Product;
  draft: BookingDraft;
  policy: string;
  mealNote: string;
}) {
  const [edit, setEdit] = useState(false);
  const { locale } = useSiteData(),
    t = useT(),
    copy = hotelDetailCopy[locale];
  const [info, facilities, rules, stay, one, total, note] = labels[locale];
  const { area, beds, benefit } = roomSummary(room.description);
  const description = area
    ? room.description.split("\n").slice(1).join("\n").trim()
    : room.description;
  const amenities = amenityLabels(room.amenity_items, lines(room.amenities));
  const policies = lines(room.stay_rules.trim() || policy);
  const guests = draft.guests ?? Math.min(room.capacity, 2);
  const nights =
    draft.date && draft.returnDate
      ? (Date.parse(draft.returnDate) - Date.parse(draft.date)) / 86400000
      : 0;
  const fmt = new Intl.DateTimeFormat(intlLocaleFor(locale), {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
  const duration =
    nights + " " + (locale === "en" && nights === 1 ? "night" : copy.nights);
  const count = draft.roomCount ?? 1;
  const invalid =
    !room.available ||
    (room.remaining ?? Infinity) < count ||
    guests > room.capacity * count;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(360px,1fr)] lg:gap-0">
      <div className="min-w-0 lg:pr-6">
        <RoomPhotos room={room} />
        {amenities.length > 0 && (
          <section className="mt-5">
            <h2 className={heading}>{facilities}</h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 text-sm font-medium sm:text-base">
              {amenities.map((a, i) => (
                <li
                  key={i}
                  className="flex items-center gap-2 sm:gap-4 [&>svg]:size-7 [&>svg]:shrink-0 sm:[&>svg]:size-8"
                >
                  <AmenityIcon
                    text={a}
                    icon={
                      room.amenity_items?.find((item) => item.title === a)?.icon
                    }
                  />
                  {a}
                </li>
              ))}
            </ul>
          </section>
        )}
        {description && (
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-on-surface-variant">
            {description}
          </p>
        )}
      </div>
      <aside className="min-w-0 space-y-5 lg:border-l lg:border-border-default lg:pl-6">
        <section>
          <h2 className={heading}>{info}</h2>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4 text-sm font-medium xl:text-base">
            {area && (
              <p className={row}>
                <svg
                  className="size-7 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden
                >
                  <rect
                    x="2"
                    y="2"
                    width="20"
                    height="20"
                    rx="2"
                    strokeDasharray="5 2"
                  />
                  <path d="M7 17 17 7M7 12v5h5m0-10h5v5" />
                </svg>
                {area}
              </p>
            )}
            {beds && (
              <p className={row}>
                <Icon name="bed" size={30} />
                {beds}
              </p>
            )}
            <p className={row}>
              <Icon name="group" size={27} />
              {room.capacity} {t.hotels.guestUnit}
            </p>
            {benefit && (
              <p className={row}>
                <AmenityIcon text={benefit} />
                {benefit}
              </p>
            )}
          </div>
          {mealNote && (
            <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-green-700">
              <Icon name="check" size={21} />
              {mealNote}
            </p>
          )}
        </section>
        {policies.length > 0 && (
          <section className="space-y-2.5 border-t border-border-default pt-4">
            <h2 className={heading}>{rules}</h2>
            {policies.map((v, i) => (
              <p className="flex items-start gap-3 text-sm leading-5" key={i}>
                <Icon
                  name={/\d+:\d+/.test(v) ? "schedule" : "info"}
                  size={20}
                />
                {v}
              </p>
            ))}
          </section>
        )}
        <section className="room-stay space-y-3 rounded-2xl bg-surface-tinted p-4 text-sm font-medium xl:text-base">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold xl:text-xl">{stay}</h2>
            {!edit && (
              <button
                className="flex items-center gap-2 font-bold text-primary"
                onClick={() => setEdit(true)}
              >
                <Icon name="edit" size={19} />
                {copy.edit}
              </button>
            )}
          </div>
          {edit ? (
            <StayEditor
              id={product.id}
              roomId={room.id}
              draft={draft}
              onDone={() => setEdit(false)}
            />
          ) : (
            <>
              <button
                className={row + " text-left"}
                onClick={() => setEdit(true)}
              >
                <Icon name="calendar_today" size={21} />
                {draft.date
                  ? fmt.format(new Date(draft.date))
                  : copy.pickDate}{" "}
                –{" "}
                {draft.returnDate
                  ? fmt.format(new Date(draft.returnDate))
                  : copy.pickDate}
              </button>
              <p className={row}>
                <Icon name="group" size={21} />
                {guests} {locale === "vi" ? "khách" : t.hotels.guestUnit} ·{" "}
                {one.replace("1", String(count))}
                {nights > 0 ? " · " + duration : ""}
              </p>
              {room.price != null && (
                <p className={row}>
                  <Icon name="sell" size={21} />
                  {formatMoney(room.price, locale)}
                  {nights > 0 ? " × " + duration : " " + t.hotels.perNight}
                </p>
              )}
              {invalid ? (
                <p role="alert" className="font-semibold text-error">
                  {!room.available || (room.remaining ?? Infinity) < count
                    ? copy.unavailable
                    : t.errors.roomCapacityExceeded}
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-3 font-extrabold">
                  <span>{total}</span>
                  <strong className="text-xl text-primary xl:text-2xl">
                    {room.price == null
                      ? t.common.requestQuote
                      : nights > 0
                        ? formatMoney(room.price * nights * count, locale)
                        : copy.pickDate}
                  </strong>
                </div>
              )}
            </>
          )}
        </section>
        {!edit && !invalid && (
          <div>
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
              initialValues={{ ...draft, guests, roomId: room.id }}
              className="w-full rounded-xl bg-primary px-4 py-3.5 text-lg font-extrabold text-on-primary hover:bg-brand-deep"
              label={room.price == null ? copy.request : copy.reserve}
            />
            <p className="mt-2 text-center text-sm text-on-surface-variant">
              {note}
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
