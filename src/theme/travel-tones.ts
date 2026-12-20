export type TravelTone = "lagoon" | "sky" | "violet" | "sunshine";

export const serviceTones = {
  hotel: "lagoon",
  tour: "sky",
  combo: "violet",
  transfer: "sunshine",
} as const satisfies Record<string, TravelTone>;
