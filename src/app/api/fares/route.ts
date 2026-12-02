import { z } from "zod";
import { errorResponse } from "@/lib/http";
import { AppError } from "@/lib/errors";
import { getCurrentMessages } from "@/lib/i18n";
import { vehicleCode } from "@/modules/travel/transfer-values";
import { getFareQuote } from "@/modules/travel/fare-service";

const code = z
  .string()
  .regex(/^[A-Z0-9_]{2,50}$/, "Mã điểm đón / trả không hợp lệ");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional();
const quoteQuery = z.object({
  departureTime: time, returnTime: time,
  pickup: code,
  dropoff: code,
  vehicle: vehicleCode.default("4cho"),
  roundTrip: z.literal("true").optional(),
});

export async function GET(request: Request) {
  try {
    const { pickup, dropoff, vehicle, roundTrip, departureTime, returnTime } = quoteQuery.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    const [t, quote] = await Promise.all([
      getCurrentMessages(),
      getFareQuote(pickup, dropoff, vehicle, Boolean(roundTrip), departureTime, returnTime),
    ]);
    if (!quote) throw new AppError(t.transfers.contactForQuote, 404);
    if (roundTrip && quote.returnPrice == null)
      throw new AppError(t.transfers.missingReturnFare, 404);
    return Response.json(quote);
  } catch (error) {
    return errorResponse(error);
  }
}
