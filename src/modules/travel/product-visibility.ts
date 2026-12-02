import "server-only";

// Route joins use r, pickup and dropoff. Product queries use p.
export const publicRouteWhere = "r.active AND pickup.active AND dropoff.active";

export const publicRouteDestinations =
  "JOIN destinations pickup ON pickup.id = r.pickup_id JOIN destinations dropoff ON dropoff.id = r.dropoff_id";

export const publicProductWhere = `
  p.active AND (
    (p.type <> 'transfer' AND p.supply_verified) OR (p.type='transfer' AND EXISTS (
      SELECT 1
      FROM transfer_fares f
      JOIN transfer_routes r ON r.code=f.route
      ${publicRouteDestinations}
      WHERE f.route=split_part(p.id,'-',2)
        AND f.vehicle=split_part(p.id,'-',3)
        AND f.active
        AND p.id='transfer-'||f.route||'-'||f.vehicle
        AND ${publicRouteWhere}
    ))
  )
`;

export const publicFareFrom = `
  FROM transfer_fares f
  JOIN transfer_routes r ON r.code=f.route
  ${publicRouteDestinations}
  JOIN products p ON p.id='transfer-'||f.route||'-'||f.vehicle AND p.type='transfer'
`;

export const publicFareWhere = `f.active AND p.active AND ${publicRouteWhere}`;

// Public views never select internal relationships, timestamps or future columns.
export const publicProductPrice = (price = "p.price") =>
  `CASE WHEN p.type='transfer' OR p.price_verified THEN ${price} END`;

export const publicProductFields = (price = "p.price") => `
  p.id,p.type,${publicProductPrice(price)} AS price,p.image,0 AS rating,p.active,
  p.position,p.collection_id,p.template_id,p.destination_id,
  concat_ws(' ',p.title,p.location,p.verified_details) AS search_text,
  CASE WHEN p.type='transfer' THEN COALESCE(t.value->>'title',p.title) ELSE p.title END AS title,
  CASE WHEN p.type='transfer' THEN COALESCE(t.value->>'description',p.description) ELSE p.verified_details END AS description,
  CASE WHEN p.type='transfer' THEN COALESCE(t.value->>'location',p.location) ELSE p.location END AS location,
  '{}'::jsonb AS content
`;
