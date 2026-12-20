import "server-only";
import { db } from "@/lib/db";
import { notifyBookingById, notifyNewBooking } from "./telegram";

async function sendInquiry(id: string) {
  const {
    rows: [row],
  } = await db.query(
    `SELECT kind, name, phone, title, vehicle, pickup_address, dropoff_address,
 departure_date::text, departure_time::text, return_date::text, return_time::text, flight_number,
 guests,distance_km,bags,details,created_at FROM travel_inquiries WHERE id=$1`,
    [id],
  );
  if (!row) return;
  await notifyNewBooking({
    source: "inquiry",
    requestId: id,
    kind: row.kind,
    customerName: row.name,
    phone: row.phone,
    serviceTitle: row.title,
    vehicle: row.vehicle,
    routeLabel: row.kind === "transfer" ? row.title : null,
    pickupAddress: row.pickup_address,
    dropoffAddress: row.dropoff_address,
    departureDate: row.departure_date,
    departureTime: row.departure_time,
    returnDate: row.return_date,
    returnTime: row.return_time,
    flightNumber: row.flight_number,
    guests: row.guests,
    distanceKm: row.distance_km,
    bags: row.bags,
    notes: row.details,
    createdAt: row.created_at,
  });
}

// Claim before doing network I/O. A crashed worker's lease expires automatically.
export async function flushNotifications(limit = 3) {
  for (let i = 0; i < limit; i++) {
    const {
      rows: [job],
    } = await db.query(`WITH due AS (
 SELECT source,request_id FROM notification_jobs WHERE attempts<6 AND next_attempt<=now()
 ORDER BY next_attempt LIMIT 1 FOR UPDATE SKIP LOCKED)
 UPDATE notification_jobs j SET attempts=attempts+1,next_attempt=now()+interval '2 minutes' * (1 << attempts)
 FROM due WHERE j.source=due.source AND j.request_id=due.request_id RETURNING j.*`);
    if (!job) break;
    try {
      if (job.source === "booking") await notifyBookingById(job.request_id);
      else await sendInquiry(job.request_id);
      await db.query(
        "DELETE FROM notification_jobs WHERE source=$1 AND request_id=$2 AND attempts=$3",
        [job.source, job.request_id, job.attempts],
      );
    } catch {
      console.error(
        "Telegram delivery pending",
        job.source,
        job.request_id,
        job.attempts,
      );
    }
  }
}
