import { after } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { readJson, errorResponse } from "@/lib/http";
import { requireSameOrigin, rateLimit } from "@/lib/request-security";
import { bookingSchema } from "@/modules/bookings/validation";
import { notifyNewBooking } from "@/modules/notifications/telegram";

const shortText = z.string().trim().max(300).default("");
const schema = bookingSchema
  .pick({
    name: true,
    phone: true,
    date: true,
    guests: true,
    returnDate: true,
    returnTime: true,
    departureTime: true,
    notes: true,
    flightNumber: true,
    distanceKm: true,
  })
  .extend({
    type: z.enum(["hotel", "tour", "combo", "transfer"]),
    submissionKey: z.uuid(),
    vehicle: shortText,
    q: shortText,
    pickup: shortText,
    dropoff: shortText,
    pickupAddress: shortText,
    dropoffAddress: shortText,
    productId: shortText,
    bags: z.coerce.number().int().min(0).max(100).optional(),
  });
export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    await rateLimit(request, "travel-inquiry", 40, 900);
    const data = schema.parse(await readJson(request));
    if (
      data.type === "hotel" &&
      (!data.returnDate || data.returnDate <= data.date)
    )
      throw new AppError("Ngày trả phòng phải sau ngày nhận phòng.");
    const transfer = data.type === "transfer";
    if (transfer && (!data.pickup || !data.dropoff || !data.departureTime))
      throw new AppError("Vui lòng nhập điểm đón, điểm trả và giờ đón.");
    if (
      transfer &&
      (data.returnDate || data.returnTime) &&
      (!data.returnDate ||
        !data.returnTime ||
        data.returnDate + "T" + data.returnTime <=
          data.date + "T" + data.departureTime)
    )
      throw new AppError("Ngày giờ chiều về phải sau chiều đi.");
    if (!transfer && !data.q)
      throw new AppError("Vui lòng nhập tên dịch vụ hoặc khu vực.");
    const title = transfer ? data.pickup + " → " + data.dropoff : data.q;
    const details = [
      data.productId && "Mã dịch vụ: " + data.productId,
      transfer && data.vehicle && "Loại xe: " + data.vehicle,
      transfer && data.pickupAddress && "Điểm đón: " + data.pickupAddress,
      transfer && data.dropoffAddress && "Điểm trả: " + data.dropoffAddress,
      transfer && data.bags != null && "Số vali: " + data.bags,
      transfer && data.flightNumber && "Chuyến bay: " + data.flightNumber,
      data.notes,
    ]
      .filter(Boolean)
      .join("\n");
    const result = await db.query(
      "INSERT INTO travel_inquiries(id,submission_key,kind,title,name,phone,departure_date,return_date,departure_time,guests,details,return_time,pickup_address,dropoff_address,vehicle,flight_number,bags,distance_km) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT(submission_key) DO NOTHING RETURNING id,created_at::text",
      [
        randomUUID(),
        data.submissionKey,
        data.type,
        title,
        data.name,
        data.phone,
        data.date,
        transfer || data.type === "hotel" ? data.returnDate : null,
        transfer ? data.departureTime : null,
        data.guests,
        details,
        transfer ? data.returnTime : null,
        transfer && data.pickupAddress ? data.pickupAddress : null,
        transfer && data.dropoffAddress ? data.dropoffAddress : null,
        transfer && data.vehicle ? data.vehicle : null,
        transfer && data.flightNumber ? data.flightNumber : null,
        transfer && data.bags != null ? data.bags : null,
        transfer ? data.distanceKm ?? null : null,
      ],
    );
    const row =
      result.rows[0] ??
      (
        await db.query(
          "SELECT id FROM travel_inquiries WHERE submission_key=$1 AND phone=$2",
          [data.submissionKey, data.phone],
        )
      ).rows[0];
    if (!row) throw new AppError("Mã gửi yêu cầu không hợp lệ.", 409);
    if (result.rowCount) {
      after(() =>
        notifyNewBooking({
          kind: data.type,
          source: "inquiry",
          requestId: row.id,
          customerName: data.name,
          phone: data.phone,
          serviceTitle: data.q || title,
          vehicle: transfer ? data.vehicle || null : null,
          routeLabel: transfer ? `${data.pickup} → ${data.dropoff}` : null,
          pickupAddress: transfer ? data.pickupAddress || null : null,
          dropoffAddress: transfer ? data.dropoffAddress || null : null,
          departureDate: data.date,
          departureTime: transfer ? data.departureTime || null : null,
          returnDate: transfer || data.type === "hotel" ? data.returnDate || null : null,
          returnTime: transfer ? data.returnTime || null : null,
          flightNumber: transfer ? data.flightNumber || null : null,
          guests: data.guests,
          distanceKm: transfer ? data.distanceKm : null,
          bags: transfer ? data.bags ?? null : null,
          referencePrice: null,
          notes: data.notes,
          createdAt: row.created_at,
        }),
      );
    }
    return Response.json(
      { id: row.id, status: "pending" },
      { status: result.rowCount ? 201 : 200 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
