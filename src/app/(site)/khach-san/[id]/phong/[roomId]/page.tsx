import type { Metadata } from "next";
import { getPublicLocale } from "@/lib/catalog";
import { getHotelDetail } from "@/modules/travel/hotel-detail";
import "../../../hotels.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogProvider } from "@/components/catalog/catalog-provider";
import { Icon } from "@/components/ui/icon";
import { RoomDetails } from "@/modules/travel/room-details";
import { hotelDetailCopy } from "@/modules/travel/hotel-detail-copy";
import { hotelDisplayDetails } from "@/modules/travel/hotel-display-details";
import { hotelDetailHref } from "@/modules/travel/product-detail-href";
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
  const draft = bookingDraft(await searchParams);
  if (draft.returnDate === draft.date) delete draft.returnDate;
  const detail = await getHotelDetail(id, locale, draft.date, draft.returnDate);
  const room = detail?.rooms.find((item) => item.id === roomId);
  if (!detail || !room) notFound();
  const { product } = detail;
  const { policy, mealNote } = hotelDisplayDetails(product);
  return (
    <main
      className="room-view public-page !bg-surface [overflow-wrap:anywhere]"
      aria-labelledby="room-title"
    >
      <div className="public-container mx-auto max-w-[1440px] pb-16 pt-4">
        <Link
          href={hotelDetailHref(id, draft) + "#hang-phong"}
          className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-primary hover:underline"
        >
          <Icon name="arrow_back" size={19} />
          {hotelDetailCopy[locale].back}
        </Link>
        <header className="pb-6 pt-2">
          <h1
            id="room-title"
            className="text-2xl font-extrabold leading-tight tracking-tight md:text-3xl xl:text-4xl"
          >
            {room.title}
          </h1>
          <p className="mt-1 text-sm font-medium text-on-surface-variant md:text-lg">
            {product.title}
          </p>
        </header>
        <CatalogProvider>
          <RoomDetails
            key={room.id}
            product={product}
            room={room}
            draft={draft}
            policy={policy}
            mealNote={mealNote}
          />
        </CatalogProvider>
      </div>
    </main>
  );
}
