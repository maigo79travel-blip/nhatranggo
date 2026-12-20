import { lookupBooking } from "@/modules/bookings/lookup";
import { requireSameOrigin, rateLimit } from "@/lib/request-security";
import { readJson, errorResponse } from "@/lib/http";
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    await rateLimit(request, "booking-lookup", 120, 60);
    const { id, phone } = await readJson(request, 1024);
    return await lookupBooking(
      typeof id === "string" ? id : "",
      typeof phone === "string" ? phone : "",
    );
  } catch (error) {
    return errorResponse(error);
  }
}
