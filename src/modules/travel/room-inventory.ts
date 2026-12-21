import "server-only";
import type { PoolClient } from "pg";
import { AppError } from "@/lib/errors";

// Serialize allocation per room type. Read occupancy in a separate statement
// after acquiring the lock, so concurrent commits are visible at READ COMMITTED.
export async function reserveRoom(
  client: PoolClient,
  roomId: string,
  productId: string,
  arrival: string,
  checkout: string,
  guests: number,
  capacityMessage: string,
  roomCount = 1,
) {
  const {
    rows: [room],
  } = await client.query<{
    price: number;
    capacity: number;
    stock: number | null;
  }>(
    "SELECT price,capacity,stock FROM rooms WHERE id=$1 AND product_id=$2 AND active AND supply_verified AND price_verified FOR UPDATE",
    [roomId, productId],
  );
  if (!room || guests > room.capacity * roomCount)
    throw new AppError(capacityMessage);
  if (room.stock !== null) {
    const {
      rows: [{ used }],
    } = await client.query("SELECT room_peak($1,$2,$3) AS used", [
      roomId,
      arrival,
      checkout,
    ]);
    if (Number(used) + roomCount > room.stock)
      throw new AppError(
        "Hạng phòng đã hết trong thời gian này. Vui lòng chọn ngày hoặc phòng khác.",
        409,
      );
  }
  return room.price;
}
