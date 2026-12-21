import { notFound } from "next/navigation";
import { getPublicLocale } from "@/lib/catalog";
import { getHotelDetail } from "@/modules/travel/hotel-detail";
import { bookingDraft } from "@/modules/travel/search";
import { HotelRequest } from "@/modules/travel/hotel-request";
import { stayCopy } from "@/modules/travel/stay-copy";

export async function generateMetadata() {
  return {
    title: stayCopy[await getPublicLocale()].title,
    robots: { index: false, follow: false },
  };
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = Object.fromEntries(
    Object.entries(await searchParams).filter(
      (e): e is [string, string] => typeof e[1] === "string",
    ),
  );
  const draft = bookingDraft(query);
  const detail = await getHotelDetail(
    id,
    await getPublicLocale(),
    draft.date,
    draft.returnDate,
  );
  if (
    !detail ||
    (query.roomId && !detail.rooms.some((room) => room.id === query.roomId))
  )
    notFound();
  const { title, image, price } = detail.product;
  return (
    <HotelRequest
      key={JSON.stringify([id, query.roomId, draft])}
      hotel={{ id, title, image, price }}
      initialRooms={detail.rooms}
      initial={{ ...draft, roomId: query.roomId }}
    />
  );
}
