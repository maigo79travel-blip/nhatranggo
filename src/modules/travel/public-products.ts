import "server-only";
import { db } from "@/lib/db";
import type { Locale } from "@/lib/locale";
import type { Product } from "@/lib/types";
import {
  publicProductFields,
  publicProductWhere,
  publicRouteDestinations,
} from "./product-visibility";
import { normalizeSearch } from "./search";
import { tourBookedGuests } from "./tour-availability";
import {
  homeHotelTerms,
  homeProductLimits,
  type HomeHotelQueryFilter,
} from "./home-catalog-options";

const sortOrders = {
  recommended: "p.position,p.id",
  price: "price NULLS LAST,p.id",
  "price-desc": "price DESC NULLS LAST,p.id",
  rating: "p.rating DESC NULLS LAST,p.position,p.id",
} as const;

const accents =
  "àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ";
const ascii = normalizeSearch(accents);
const pattern = (value: string) =>
  "%" + normalizeSearch(value).replace(/[\\%_]/g, "\\$&") + "%";

const localizedTitle = "COALESCE(t.value->>'title',p.title)";
const localizedLocation = "COALESCE(t.value->>'location',p.location)";
const localizedSearch = `translate(lower(concat_ws(' ',${localizedTitle},${localizedLocation})), '${accents}', '${ascii}')`;
const categorySearch = `translate(lower(concat_ws(' ',${localizedTitle},${localizedLocation},p.title,p.location,concat_ws(' ',p.description,p.verified_details,p.content::text,CASE WHEN p.type='hotel' THEN (SELECT string_agg(a.title,' ') FROM amenities a WHERE a.id=ANY(p.amenity_ids) AND a.active) END))), '${accents}', '${ascii}')`;

const geographicSearch = `translate(lower(concat_ws(' ',${localizedTitle},${localizedLocation},p.title,p.location)),'${accents}','${ascii}')`;

export async function listHomeProducts(locale: Locale) {
  const { rows } = await db.query<Product>(
    `SELECT card.*
     FROM unnest($2::text[], $3::int[]) AS section(type, size)
     CROSS JOIN LATERAL (
       SELECT ${publicProductFields("p.price")},p.featured
       FROM products p LEFT JOIN translations t
         ON t.entity='product' AND t.entity_key=p.id AND t.locale=$1
       WHERE p.type=section.type AND p.active AND (p.type='hotel' OR p.supply_verified)
       ORDER BY p.featured DESC,p.position,p.id LIMIT section.size
     ) AS card
     ORDER BY card.featured DESC,card.position,card.id`,
    [locale, Object.keys(homeProductLimits), Object.values(homeProductLimits)],
  );
  return rows;
}

export async function findHomeSearchTypes(
  locale: Locale,
  queries: readonly string[],
) {
  if (!queries.length) return new Map<string, string[]>();
  const { rows } = await db.query<{ query: string; types: string[] }>(
    `SELECT suggestion.query, array_agg(DISTINCT p.type) AS types
     FROM unnest($2::text[], $3::text[]) AS suggestion(query, pattern)
     JOIN products p ON p.active AND (p.type='hotel' OR p.supply_verified) AND p.type IN ('hotel','tour','combo')
     LEFT JOIN translations t
       ON t.entity='product' AND t.entity_key=p.id AND t.locale=$1
     WHERE ${localizedSearch} LIKE suggestion.pattern
     GROUP BY suggestion.query`,
    [locale, queries, queries.map(pattern)],
  );
  return new Map(rows.map(({ query, types }) => [query, types]));
}

export async function listPublicProducts({
  locale,
  types,
  query = "",
  sort = "recommended",
  featuredFirst = false,
  homeHotelFilter,
  destination,
  productId,
  area,
  categoryTerms,
  date,
  returnDate,
  guests,
  roomCount,
  limit,
  offset = 0,
}: {
  locale: Locale;
  types?: readonly string[];
  query?: string;
  sort?: keyof typeof sortOrders;
  featuredFirst?: boolean;
  homeHotelFilter?: HomeHotelQueryFilter;
  destination?: string;
  productId?: string;
  area?: string;
  categoryTerms?: readonly string[];
  date?: string;
  returnDate?: string;
  guests?: number;
  roomCount?: number;
  limit?: number;
  offset?: number;
}) {
  const values: unknown[] = [locale];
  const bind = (value: unknown) => "$" + values.push(value);
  const where = [publicProductWhere];
  if (types?.length) where.push(`p.type=ANY(${bind(types)}::text[])`);
  if (productId) where.push(`p.id=${bind(productId)}`);
  if (area) {
    const areaName = bind(area);
    where.push(`(p.location=${areaName} OR EXISTS (SELECT 1 FROM destinations d
      WHERE d.id=p.destination_id AND d.active AND d.name=${areaName}))`);
  }
  if (destination) where.push(`p.destination_id=${bind(destination)}::uuid`);
  const search = query.split(/[,;]/).map(normalizeSearch).filter(Boolean);
  if (search.length) {
    where.push(`translate(lower(concat_ws(' ',${localizedTitle}, ${localizedLocation},
      CASE WHEN p.type='hotel' THEN (SELECT string_agg(concat_ws(' ',a.title,to_jsonb(a)->>($1::text)), ' ') FROM amenities a WHERE a.id=ANY(p.amenity_ids) AND a.active) END,
      CASE WHEN p.type='transfer' THEN (SELECT pickup.name||' '||dropoff.name
        FROM transfer_routes r ${publicRouteDestinations} WHERE r.code=split_part(p.id,'-',2)) END)), '${accents}', '${ascii}') LIKE ANY(${bind(search.map(pattern))}::text[])`);
  }
  if (categoryTerms?.length)
    where.push(
      `${categorySearch} LIKE ANY(${bind(categoryTerms.map(pattern))}::text[])`,
    );
  if (homeHotelFilter && homeHotelFilter !== "all") {
    const filterSearch =
      homeHotelFilter === "cam-ranh" || homeHotelFilter === "nha-trang"
        ? geographicSearch
        : categorySearch;
    where.push(
      homeHotelFilter === "special-deal"
        ? "p.original_price > p.price"
        : `${filterSearch} LIKE ANY(${bind(homeHotelTerms[homeHotelFilter].map(pattern))}::text[])`,
    );
  }
  const departureJoin = date
    ? `LEFT JOIN departures d ON p.type='tour' AND d.product_id=p.id AND d.supply_verified AND d.date=${bind(date)}::date`
    : "";
  if (date)
    where.push(`(p.type<>'tour'
      OR (d.id IS NULL AND NOT EXISTS (SELECT 1 FROM departures other WHERE other.product_id=p.id AND other.supply_verified))
      OR (d.active AND (d.capacity IS NULL OR d.capacity-${tourBookedGuests}>=${bind(guests ?? 1)})))`);
  where.push(hotelAvailability(bind, guests, date, returnDate, roomCount));
  if (guests) {
    const capacity = bind(guests);
    where.push(`(p.type<>'transfer' OR EXISTS (SELECT 1 FROM transfer_vehicle_types v
      WHERE v.code=split_part(p.id,'-',3) AND v.passenger_capacity>=${capacity}))`);
  }

  const fields = date
    ? publicProductFields("COALESCE(d.price_override,p.price)")
    : publicProductFields();
  return (
    await db.query<Product>(
      `SELECT ${fields},p.featured
       FROM products p LEFT JOIN translations t
         ON t.entity='product' AND t.entity_key=p.id AND t.locale=$1
       ${departureJoin}
       WHERE ${where.join(" AND ")}
       ORDER BY ${featuredFirst ? "p.featured DESC," : ""}${sortOrders[sort]} LIMIT ${bind(limit ?? null)} OFFSET ${bind(offset)}`,
      values,
    )
  ).rows;
}

function hotelAvailability(
  bind: (value: unknown) => string,
  guests?: number,
  date?: string,
  returnDate?: string,
  roomCount = 1,
) {
  if (guests || (date && returnDate)) {
    const enough = guests
      ? `AND r.capacity>=${bind(Math.ceil(guests / roomCount))}`
      : "";
    const available =
      date && returnDate && returnDate > date
        ? `AND (r.stock IS NULL OR r.stock>=${bind(roomCount)}+room_peak(r.id,${bind(date)}::date,${bind(returnDate)}::date))`
        : `AND (r.stock IS NULL OR r.stock>=${bind(roomCount)})`;
    return `(p.type<>'hotel' OR NOT EXISTS (SELECT 1 FROM rooms r WHERE r.product_id=p.id AND r.active)
      OR EXISTS (SELECT 1 FROM rooms r WHERE r.product_id=p.id AND r.active ${enough} ${available}))`;
  }
  return "TRUE";
}

export async function availableHotelIds(
  date: string,
  returnDate: string,
  guests: number,
  roomCount = 1,
) {
  const values: unknown[] = [];
  const availability = hotelAvailability(
    (value) => "$" + values.push(value),
    guests,
    date,
    returnDate,
    roomCount,
  );
  const { rows } = await db.query<{ id: string }>(
    `SELECT p.id FROM products p WHERE p.type='hotel' AND ${publicProductWhere} AND ${availability}`,
    values,
  );
  return rows.map((row) => row.id);
}
