import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getCurrentMessages } from "@/lib/i18n";
import { getBookingByIdAndPhone } from "./service";
export async function lookupBooking(id: string, phone: string) {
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
}
