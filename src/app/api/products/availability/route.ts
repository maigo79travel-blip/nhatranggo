import { z } from "zod";
import { errorResponse } from "@/lib/http";
import { rateLimit } from "@/lib/request-security";
import { availableHotelIds } from "@/modules/travel/public-products";
import { vietnamToday } from "@/modules/travel/search";

const stay = z
  .object({
    date: z.iso.date(),
    returnDate: z.iso.date(),
    roomCount: z.coerce.number().int().min(1).max(100).default(1),
    guests: z.coerce.number().int().min(1).max(100),
  })
  .refine(
    ({ date, returnDate }) => date >= vietnamToday() && returnDate > date,
    "Ngày lưu trú không hợp lệ",
  );

export async function GET(request: Request) {
  try {
    const { date, returnDate, guests, roomCount } = stay.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    await rateLimit(request, "hotel-availability", 120, 60);
    return Response.json(
      await availableHotelIds(date, returnDate, guests, roomCount),
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
