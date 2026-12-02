import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/locale";
import {
  publicFareFrom,
  publicFareWhere,
  publicProductWhere,
} from "./product-visibility";
import { normalizeSearch } from "./search";
import type { SearchChoice } from "./search-input";

export const hotelSearchChoices = cache(async (): Promise<SearchChoice[]> => {
  const [hotels, areas] = await Promise.all([
    db.query<{ id: string; title: string; location: string }>(
      `SELECT p.id, p.title,p.location
     FROM products p
     WHERE p.type='hotel' AND ${publicProductWhere} ORDER BY p.position,p.id`,
    ),
    db.query<{ name: string }>(
      `SELECT name FROM destinations WHERE active AND code=ANY($1::text[]) ORDER BY name`,
      [["NT_CENTER", "BAI_DAI", "DOC_LET", "DALAT", "TUY_HOA"]],
    ),
  ]);
  return [
    ...Array.from(
      new Set(
        [
          ...hotels.rows.map((row) => row.location),
          ...areas.rows.map((row) => row.name),
        ].filter(Boolean),
      ),
      (area) => ({ label: area, area }),
    ),
    ...hotels.rows.map((row) => ({ label: row.title, id: row.id })),
  ];
});

export const transferSearchPlaces = cache(async (locale: Locale) => {
  const { rows } = await db.query<{ code: string; name: string }>(
    `SELECT DISTINCT place.code,place.name ${publicFareFrom}
     CROSS JOIN LATERAL (VALUES (pickup.code,pickup.name),(dropoff.code,dropoff.name)) AS place(code,name)
     WHERE ${publicFareWhere} ORDER BY place.name`,
  );
  const labels = getMessages(locale).destinations;
  return rows.map((row) => ({ ...row, label: labels[row.code] || row.name }));
});

export function resolveTransferPlace(
  places: Awaited<ReturnType<typeof transferSearchPlaces>>,
  value: string,
) {
  const term = normalizeSearch(value);
  return places.find((place) =>
    [place.name, place.label, place.code].some(
      (s) => normalizeSearch(s) === term,
    ),
  )?.code;
}
