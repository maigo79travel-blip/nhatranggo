import { after } from "next/server";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getCurrentMessages } from "@/lib/i18n";
import { errorResponse, readJson } from "@/lib/http";
import { rateLimit, requireSameOrigin } from "@/lib/request-security";
import { bookingSchema } from "@/modules/bookings/validation";
import {
  createBooking,
  getBookingByIdAndPhone,
} from "@/modules/bookings/service";
import { notifyBookingById } from "@/modules/notifications/telegram";

export async function POST(request: Request) {
  try {
    const t = await getCurrentMessages();
    requireSameOrigin(request, t.errors.invalidRequest);
    const input = bookingSchema.parse(await readJson(request));
    await rateLimit(request, "booking", 40, 900);
    const created = await createBooking(input);
    after(() => notifyBookingById(created.id));
    return Response.json(created, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function GET(request: Request) {
  try {
    await rateLimit(request, "booking-lookup", 120, 60);
    const params = new URL(request.url).searchParams;
    const id = params.get("id") || "";
    const phone = params.get("phone") || "";
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      ) ||
      !/^(\+84|0)[0-9]{9,10}$/.test(phone)
    ) {
      const t = await getCurrentMessages();
      throw new AppError(t.errors.missingLookupParams);
    }
    const booking =
      (await getBookingByIdAndPhone(id, phone)) ??
      (
        await db.query(
          "SELECT title,status,departure_date::text,return_date::text,return_time,departure_time,guests,CASE WHEN status IN ('confirmed','completed') THEN confirmed_total END AS confirmed_total FROM travel_inquiries WHERE id=$1 AND phone=$2",
          [id, phone],
        )
      ).rows[0];
    if (!booking) {
      const t = await getCurrentMessages();
      throw new AppError(t.errors.bookingNotFound, 404);
    }
    return Response.json(booking, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
