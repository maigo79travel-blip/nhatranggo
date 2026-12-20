import { after } from "next/server";
import { z } from "zod";
import { lookupBooking } from "@/modules/bookings/lookup";
import { getCurrentMessages } from "@/lib/i18n";
import { errorResponse, readJson } from "@/lib/http";
import { rateLimit, requireSameOrigin } from "@/lib/request-security";
import { bookingSchema } from "@/modules/bookings/validation";
import { createBooking } from "@/modules/bookings/service";
import { flushNotifications } from "@/modules/notifications/queue";

export async function POST(request: Request) {
  try {
    const t = await getCurrentMessages();
    requireSameOrigin(request, t.errors.invalidRequest);
    const body = await readJson(request);
    const key = z.uuid().optional().parse(body.submissionKey);
    const input = bookingSchema.parse(body);
    await rateLimit(request, "booking", 40, 900);
    const created = await createBooking(input, undefined, key);
    if (created.replayed) return Response.json(created);
    after(() => flushNotifications());
    return Response.json(created, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function GET(request: Request) {
  try {
    await rateLimit(request, "booking-lookup", 120, 60);
    const params = new URL(request.url).searchParams;
    return await lookupBooking(
      params.get("id") || "",
      params.get("phone") || "",
    );
  } catch (error) {
    return errorResponse(error);
  }
}
