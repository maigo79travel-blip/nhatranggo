import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { errorResponse } from "@/lib/http";
import { getCurrentMessages } from "@/lib/i18n";
import {
  publicProductPrice,
  publicProductWhere,
} from "@/modules/travel/product-visibility";
import { getTransferFareForProduct } from "@/modules/travel/fare-service";
import { bookingDraft, vietnamToday } from "@/modules/travel/search";
import { getPublicLocale } from "@/lib/catalog";
import { listPublicHotelRooms } from "@/modules/travel/hotel-detail";
import { listBookableTourDepartures } from "@/modules/travel/tour-availability";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const id = z
      .string()
      .min(1)
      .max(100)
      .parse((await params).id);
    const [
      t,
      {
        rows: [product],
      },
    ] = await Promise.all([
      getCurrentMessages(),
      db.query<{
        type: string;
        child_price: string | null;
        inclusions: string | null;
        price: number | null;
        tour_scheduled: boolean;
      }>(
        `SELECT p.content->'tour-child-price'->>'value' AS child_price,COALESCE(NULLIF(p.content->'combo-options'->>'value',''),p.content->'tour-included'->>'value') AS inclusions,p.type, ${publicProductPrice()} AS price, p.type='tour' AND EXISTS(
           SELECT 1 FROM departures d WHERE d.product_id=p.id AND d.supply_verified
         ) AS tour_scheduled FROM products p WHERE p.id=$1 AND ${publicProductWhere}`,
        [id],
      ),
    ]);
    if (!product) throw new AppError(t.errors.productNotFound, 404);
    const draft = bookingDraft(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    const rooms =
      product.type === "hotel"
        ? await listPublicHotelRooms(
            id,
            draft.date,
            draft.returnDate,
            await getPublicLocale(),
          )
        : [];
    const departures =
      product.type === "tour"
        ? await listBookableTourDepartures(id, vietnamToday())
        : [];
    const quote =
      product.type === "transfer" ? await getTransferFareForProduct(id) : null;
    if (product.type === "transfer" && !quote)
      throw new AppError(t.errors.transferUnavailable, 404);
    const inclusions = String(product.inclusions ?? "");
    return Response.json({
      ...(product.type === "combo"
        ? {
            includesFlight: /máy bay|chuyến bay|flight|airfare/i.test(
              inclusions,
            ),
            includesStay: /đêm|resort|khách sạn|hotel|night/i.test(inclusions),
          }
        : {}),
      childPrice: /^\d{1,9}$/.test(product.child_price ?? "")
        ? Number(product.child_price)
        : null,
      rooms,
      departures,
      ...(product.type === "tour"
        ? { tourScheduled: product.tour_scheduled, basePrice: product.price }
        : {}),
      ...(quote ? { maxGuests: quote.maxGuests } : {}),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
