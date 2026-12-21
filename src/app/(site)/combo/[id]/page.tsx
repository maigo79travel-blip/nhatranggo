import {detailMetadata} from "@/modules/travel/detail-metadata";
import type { Metadata } from "next";
import { getPublicLocale } from "@/lib/catalog";
import { getTourDetail } from "@/modules/travel/tour-detail";
import { TripDetailView } from "@/modules/travel/trip-detail-view";
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const detail = await getTourDetail(
    (await params).id,
    await getPublicLocale(),
    "combo",
  );
  if (!detail) return { robots: { index: false, follow: false } };
  return detailMetadata(detail.product,detail.summary);
}
export default async function Page({ params, searchParams }: Props) {
  return (
    <TripDetailView
      id={(await params).id}
      query={await searchParams}
      type="combo"
    />
  );
}
