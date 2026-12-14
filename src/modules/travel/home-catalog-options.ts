export const homeProductLimits = { hotel: 6, tour: 3, combo: 3 } as const;

export const homeHotelFilters = [
  "all",
  "cam-ranh",
  "nha-trang",
  "near-beach",
  "infinity-pool",
] as const;

export type HomeHotelFilter = (typeof homeHotelFilters)[number];
// Keep existing API links working while the Home tabs follow their displayed labels.
export const homeHotelQueryFilters = [
  ...homeHotelFilters,
  "family",
  "resort",
  "special-deal",
] as const;
export type HomeHotelQueryFilter = (typeof homeHotelQueryFilters)[number];

export const homeHotelTerms = {
  "cam-ranh": ["cam ranh", "bãi dài"],
  "nha-trang": ["nha trang", "trần phú", "lộc thọ"],
  "infinity-pool": ["hồ bơi vô cực", "bể bơi vô cực", "infinity pool"],
  "near-beach": [
    "gần biển",
    "sát biển",
    "bãi biển",
    "bờ biển",
    "bãi dài",
    "trần phú",
    "beach",
  ],
  family: [
    "gia đình",
    "trẻ em",
    "cho bé",
    "dưới 12",
    "water park",
    "cinema",
    "căn hộ",
  ],
  resort: ["resort"],
} as const;
