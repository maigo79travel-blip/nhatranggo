export type Coordinates = [longitude: number, latitude: number];
export type PlaceSuggestion = {
  label: string;
  detail: string;
  coordinates: Coordinates;
};

// Coordinates of the two default locations in the original BookingForm.
const legacyPlaces: (PlaceSuggestion & { keywords: string })[] = [
  {
    label: "Sân bay quốc tế Cam Ranh",
    detail: "Cam Ranh",
    coordinates: [109.2194, 11.9981],
    keywords: "sân bay quốc tế cam ranh cam ranh airport cxr",
  },
  {
    label: "Trung tâm Nha Trang",
    detail: "Nha Trang",
    coordinates: [109.1967, 12.2388],
    keywords: "trung tâm nha trang nha trang center centre",
  },
];

function normalizePlace(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .trim();
}

export function legacyPlaceSuggestions(query: string): PlaceSuggestion[] {
  const terms = normalizePlace(query).split(/\s+/);
  return legacyPlaces
    .filter(({ keywords }) =>
      terms.every((term) => normalizePlace(keywords).includes(term)),
    )
    .map(({ label, detail, coordinates }) => ({ label, detail, coordinates }));
}

export function validCoordinates(point: unknown): point is Coordinates {
  return (
    Array.isArray(point) &&
    point.length === 2 &&
    point.every(Number.isFinite) &&
    Math.abs(point[0]) <= 180 &&
    Math.abs(point[1]) <= 90
  );
}

export function routeDistanceKm(body: {
  code?: string;
  routes?: { distance?: number }[];
}) {
  const meters = body.routes?.[0]?.distance;
  if (
    body.code !== "Ok" ||
    typeof meters !== "number" ||
    !Number.isFinite(meters) ||
    meters < 0 ||
    meters > 10000000
  )
    return null;
  return Math.round(meters / 100) / 10;
}
