/** Local pickup time in Vietnam. Airport–Bãi Dài has no matching supplier row. */
const routeGroups: Record<string, "airport" | "local" | "intercity"> = {
  CXR_NT_CENTER: "airport",
  NT_CENTER_CXR: "airport",
  NT_CENTER_DOC_LET: "local",
  DOC_LET_NT_CENTER: "local",
  NT_CENTER_DALAT: "intercity",
  DALAT_NT_CENTER: "intercity",
  NT_CENTER_TUY_HOA: "intercity",
  TUY_HOA_NT_CENTER: "intercity",
};

export function transferFareGroup(route: string) {
  return Object.hasOwn(routeGroups, route) ? routeGroups[route] : "unverified";
}

export function transferLegPrice(route: string, basePrice: number, pickupTime?: string) {
  const group = transferFareGroup(route);
  const night = pickupTime && (pickupTime >= "21:00" || pickupTime < "06:00");
  const nightSurcharge = night && (group === "airport" || group === "local") ? 50000 : 0;
  return { basePrice, nightSurcharge, total: basePrice + nightSurcharge };
}

export function transferTerms(route: string, t: {
  airportTerms: string; localTerms: string; intercityTerms: string; unverifiedTerms: string; nightTerms: string;
}) {
  const group = transferFareGroup(route);
  switch (group) {
    case "airport": return t.airportTerms + " " + t.nightTerms;
    case "local": return t.localTerms + " " + t.nightTerms;
    case "intercity": return t.intercityTerms;
    default: return t.unverifiedTerms;
  }
}
