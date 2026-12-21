import {detailMetadata} from "@/modules/travel/detail-metadata";
import type { Metadata } from "next";
import { getPublicLocale } from "@/lib/catalog";
import { getPublicDetail } from "@/modules/travel/public-detail";
import { HotelView } from "./hotel-view";
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getPublicDetail(
    "hotel",
    (await params).id,
    await getPublicLocale(),
  );
  if (!product) return { robots: { index: false, follow: false } };
  return detailMetadata(product,product.description);
}

export default async function HotelDetailPage({ params, searchParams }: Props) {
  return <HotelView id={(await params).id} query={await searchParams} />;
}
