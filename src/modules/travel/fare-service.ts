import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import { publicFareFrom, publicFareWhere } from "./product-visibility";

import { transferLegPrice } from "./transfer-pricing";

type FareRow = {
  route: string;
  reverseRoute: string;
  price: number;
  productId: string;
  maxGuests: number;
  returnPrice: number | null;
};

async function findFare(
  selection: string,
  params: readonly string[],
  roundTrip: boolean,
  departureTime?: string,
  returnTime?: string,
  connection: Pick<PoolClient, "query"> = db,
) {
  const { rows } = await connection.query<FareRow>(
    `SELECT outbound.route,outbound.reverse_route AS "reverseRoute",outbound.price,outbound.id AS "productId",outbound.capacity AS "maxGuests",
       CASE WHEN $${params.length + 1}::boolean THEN (
         SELECT f.price ${publicFareFrom}
         WHERE pickup.id=outbound.dropoff_id AND dropoff.id=outbound.pickup_id
           AND f.route=pickup.code||'_'||dropoff.code
           AND f.vehicle=outbound.vehicle AND ${publicFareWhere}
       ) END AS "returnPrice"
     FROM (
       SELECT f.route,dropoff.code||'_'||pickup.code AS reverse_route,f.price,p.id,f.vehicle,r.pickup_id,r.dropoff_id,v.passenger_capacity AS capacity
       ${publicFareFrom}
       JOIN transfer_vehicle_types v ON v.code=f.vehicle
       WHERE ${selection} AND ${publicFareWhere}
     ) AS outbound`,
    [...params, roundTrip],
  );
  const row = rows[0];
  if (!row) return null;
  const outbound = transferLegPrice(row.route, row.price, departureTime);
  const inbound = row.returnPrice == null ? null : transferLegPrice(row.reverseRoute, row.returnPrice, returnTime);
  return {
    productId: row.productId, maxGuests: row.maxGuests,
    price: outbound.total, basePrice: outbound.basePrice, nightSurcharge: outbound.nightSurcharge,
    returnPrice: inbound?.total ?? null, returnBasePrice: inbound?.basePrice ?? null,
    returnNightSurcharge: inbound?.nightSurcharge ?? null,
    total: outbound.total + (inbound?.total ?? 0),
  };
}

export function getFareQuote(
  pickup: string,
  dropoff: string,
  vehicle: string,
  roundTrip = false,
  departureTime?: string,
  returnTime?: string,
) {
  return findFare(
    "pickup.code=$1 AND dropoff.code=$2 AND f.route=$1||'_'||$2 AND f.vehicle=$3",
    [pickup, dropoff, vehicle],
    roundTrip, departureTime, returnTime,
  );
}

export function getTransferFareForProduct(
  id: string,
  roundTrip = false,
  client?: PoolClient,
  departureTime?: string,
  returnTime?: string,
) {
  return findFare(
    "p.id=$1 AND f.route=split_part($1,'-',2) AND f.vehicle=split_part($1,'-',3)",
    [id],
    roundTrip,
    departureTime, returnTime, client,
  );
}
