export const homeProductLimits = { hotel: 6, tour: 3, combo: 3 } as const;

export const homeHotelFilters = ["all", "resort"] as const;

export type HomeHotelFilter = (typeof homeHotelFilters)[number];

export const homeHotelTerms = { resort: ["resort"] } as const;
