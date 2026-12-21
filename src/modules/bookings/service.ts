import brand from "@/config/brand.json";
import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import type { z } from "zod";
import type { bookingSchema } from "./validation";
import type { Booking } from "@/lib/types";
import { AppError } from "@/lib/errors";
import { getCurrentMessages } from "@/lib/i18n";
import { publicProductWhere } from "@/modules/travel/product-visibility";
import { getTransferFareForProduct } from "@/modules/travel/fare-service";
import { reserveTourSeats } from "@/modules/travel/tour-availability";
import { reserveRoom } from "@/modules/travel/room-inventory";
import { lockSubmission } from "./submissions";
type CreateBookingInput = z.infer<typeof bookingSchema>;
export async function createBooking(
  input: CreateBookingInput,
  actorId?: string,
  submissionKey?: string,
) {
  const t = await getCurrentMessages();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const message = t.errors.bookingReceivedTemplate.replace(
      "{brand}",
      brand.name,
    );
    const submission = submissionKey
      ? await lockSubmission(client, submissionKey, input)
      : null;
    if (submission?.id) {
      await client.query("COMMIT");
      return { id: submission.id, message, status: "pending", replayed: true };
    }
    const product = (
      await client.query(
        `SELECT p.price,p.price_verified,p.type FROM products p WHERE p.id=$1 AND ${publicProductWhere} FOR SHARE OF p`,
        [input.productId],
      )
    ).rows[0];
    if (!product) throw new AppError(t.errors.productNotFound, 404);
    if (product.type !== "transfer" && !product.price_verified)
      throw new AppError(t.common.requestQuote, 409);
    let price = product.price;
    let transferQuote = null;
    let returnPrice: number | null = null;
    if (
      product.type === "hotel" &&
      (!input.returnDate || input.returnDate <= input.date)
    )
      throw new AppError(t.errors.checkOutAfterCheckIn);
    if (
      product.type !== "transfer" &&
      (input.departureTime ||
        input.returnTime ||
        input.flightNumber ||
        input.pickupAddress ||
        input.dropoffAddress ||
        input.bags != null ||
        input.distanceKm != null)
    )
      throw new AppError(t.errors.transferDetailsInvalid);
    if (
      product.type !== "hotel" &&
      product.type !== "transfer" &&
      input.returnDate
    )
      throw new AppError(t.errors.noReturnDate);
    if (product.type === "transfer") {
      if (!input.departureTime) throw new AppError(t.errors.pickupTimeRequired);
      const roundTrip = Boolean(input.returnDate || input.returnTime);
      if (
        roundTrip &&
        (!input.returnDate ||
          !input.returnTime ||
          `${input.returnDate}T${input.returnTime}` <=
            `${input.date}T${input.departureTime}`)
      )
        throw new AppError(t.transfers.returnAfterDepartureError);
      const offer = await getTransferFareForProduct(
        input.productId,
        roundTrip,
        client,
        input.departureTime,
        input.returnTime,
      );
      if (!offer) throw new AppError(t.errors.transferUnavailable, 404);
      if (input.guests > offer.maxGuests)
        throw new AppError(
          t.transfers.maxGuestsTemplate.replace("{n}", String(offer.maxGuests)),
        );
      if (roundTrip && offer.returnPrice == null)
        throw new AppError(t.transfers.missingReturnFare);
      if (!input.pickupAddress || !input.dropoffAddress || input.bags == null)
        throw new AppError(
          [
            t.transfers.pickupAddress,
            t.transfers.dropoffAddress,
            t.transfers.bags,
          ].join(" · "),
        );
      transferQuote = {
        basePrice: offer.basePrice,
        nightSurcharge: offer.nightSurcharge,
        returnBasePrice: offer.returnBasePrice,
        returnNightSurcharge: offer.returnNightSurcharge,
        total: offer.total,
      };
      price = offer.price;
      returnPrice = offer.returnPrice;
    }
    const roomCount = input.roomCount ?? 1;
    if (roomCount > input.guests || (roomCount > 1 && !input.roomId))
      throw new AppError(t.errors.roomCapacityExceeded);
    if (input.roomId) {
      if (product.type !== "hotel")
        throw new AppError(t.errors.roomTypeInvalid);
      price = await reserveRoom(
        client,
        input.roomId,
        input.productId,
        input.date,
        input.returnDate!,
        input.guests,
        t.errors.roomCapacityExceeded,
        roomCount,
      );
    }
    if (product.type === "hotel" && !input.roomId) {
      const rooms = await client.query(
        "SELECT 1 FROM rooms WHERE product_id=$1 AND active AND supply_verified LIMIT 1",
        [input.productId],
      );
      if (rooms.rowCount) throw new AppError(t.errors.roomRequired);
    }
    if (product.type === "tour")
      price =
        (await reserveTourSeats(
          client,
          input.productId,
          input.date,
          input.guests,
        )) ?? price;
    const bookingId = randomUUID();
    await client.query(
      "INSERT INTO bookings(id,product_id,customer_name,phone,departure_date,guests,unit_price,notes,return_date,departure_time,room_id,return_time,return_unit_price,flight_number,transfer_quote,pickup_address,dropoff_address,bags,distance_km,room_count) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)",
      [
        bookingId,
        input.productId,
        input.name,
        input.phone,
        input.date,
        input.guests,
        price,
        input.notes,
        input.returnDate ?? null,
        input.departureTime ?? null,
        input.roomId ?? null,
        input.returnTime ?? null,
        returnPrice,
        input.flightNumber || null,
        transferQuote,
        input.pickupAddress ?? null,
        input.dropoffAddress ?? null,
        input.bags ?? null,
        input.distanceKm ?? null,
        roomCount,
      ],
    );
    await client.query(
      "INSERT INTO customers(id,name,phone) VALUES($1,$2,$3) ON CONFLICT(phone) DO UPDATE SET name=EXCLUDED.name",
      [randomUUID(), input.name, input.phone],
    );
    await client.query(
      "INSERT INTO booking_history(id,booking_id,status,actor_id,notes) VALUES($1,$2,'pending',$3,$4)",
      [
        randomUUID(),
        bookingId,
        actorId ?? null,
        actorId ? "Nhân viên tạo đơn thủ công" : "Khách gửi yêu cầu",
      ],
    );
    if (submission)
      await client.query(
        "INSERT INTO booking_submissions(key,digest,booking_id) VALUES($1,$2,$3)",
        [submissionKey, submission.digest, bookingId],
      );
    if (!actorId)
      await client.query(
        "INSERT INTO notification_jobs(source,request_id) VALUES('booking',$1)",
        [bookingId],
      );
    await client.query("COMMIT");
    return {
      id: bookingId,
      status: "pending",
      message,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function getBookingByIdAndPhone(
  id: string,
  phone: string,
): Promise<Booking | null> {
  const { rows } = await db.query(
    "SELECT b.id,b.room_count,b.status,b.departure_date::text AS departure_date,b.return_date::text AS return_date,b.departure_time,b.return_time,b.return_unit_price,b.transfer_quote,CASE WHEN b.status IN ('confirmed','completed') THEN b.confirmed_total END AS confirmed_total,b.pickup_address,b.dropoff_address,b.bags,b.flight_number,b.guests,b.unit_price,b.notes,p.title FROM bookings b JOIN products p ON p.id=b.product_id WHERE b.id=$1 AND b.phone=$2",
    [id, phone],
  );
  return rows[0] || null;
}
