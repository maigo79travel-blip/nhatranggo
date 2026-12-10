export type TransferRouteCategory = "airport" | "local" | "intercity";

const unverifiedRoutes = new Set(["CXR_BAI_DAI", "BAI_DAI_CXR"]);

/** Local pickup time in Vietnam. Airport–Bãi Dài has no matching supplier row. */
const routeGroups: Record<string, TransferRouteCategory> = {
  CXR_NT_CENTER: "airport",
  NT_CENTER_CXR: "airport",
  CXR_NT_NORTH: "airport",
  NT_NORTH_CXR: "airport",
  CXR_NT_WEST: "airport",
  NT_WEST_CXR: "airport",
  CXR_NT_NORTH_WEST: "airport",
  NT_NORTH_WEST_CXR: "airport",
  NT_CENTER_DOC_LET: "local",
  DOC_LET_NT_CENTER: "local",
  NT_CENTER_VINWONDER: "local",
  VINWONDER_NT_CENTER: "local",
  NT_NORTH_VINWONDER: "local",
  VINWONDER_NT_NORTH: "local",
  NT_WEST_VINWONDER: "local",
  VINWONDER_NT_WEST: "local",
  NT_NORTH_WEST_VINWONDER: "local",
  VINWONDER_NT_NORTH_WEST: "local",
  BAI_DAI_VINWONDER: "local",
  VINWONDER_BAI_DAI: "local",
  CXR_VINWONDER: "local",
  VINWONDER_CXR: "local",
  NT_CENTER_BAI_DAI: "local",
  BAI_DAI_NT_CENTER: "local",
  NT_CENTER_BA_HO: "local",
  BA_HO_NT_CENTER: "local",
  NT_CENTER_YANG_BAY: "local",
  YANG_BAY_NT_CENTER: "local",
  NT_CENTER_CITY_10H: "local",
  NT_CENTER_CITY_1H: "local",
  NT_CENTER_DALAT: "intercity",
  DALAT_NT_CENTER: "intercity",
  NT_CENTER_TUY_HOA: "intercity",
  TUY_HOA_NT_CENTER: "intercity",
  NT_CENTER_MUI_NE: "intercity",
  MUI_NE_NT_CENTER: "intercity",
  CXR_MUI_NE: "intercity",
  MUI_NE_CXR: "intercity",
  NT_CENTER_HCM: "intercity",
  HCM_NT_CENTER: "intercity",
  CXR_HCM: "intercity",
  HCM_CXR: "intercity",
  NT_CENTER_QUY_NHON: "intercity",
  CXR_QUY_NHON: "intercity",
  NT_CENTER_DANANG: "intercity",
  DANANG_NT_CENTER: "intercity",
  NT_CENTER_DALAT_1D: "intercity",
  NT_CENTER_DALAT_2D1N: "intercity",
  HCM_MUI_NE: "intercity",
  MUI_NE_HCM: "intercity",
};

export function transferFareGroup(
  route: string,
  category?: TransferRouteCategory,
): TransferRouteCategory | "unverified" {
  if (unverifiedRoutes.has(route)) return "unverified";
  // A category controls browsing. Only a documented route has supplier terms.
  if (!Object.hasOwn(routeGroups, route)) return "unverified";
  const documented = routeGroups[route];
  return category && category !== documented ? "unverified" : documented;
}

export function transferLegPrice(
  route: string,
  basePrice: number,
  pickupTime?: string,
  category?: TransferRouteCategory,
) {
  const group = transferFareGroup(route, category);
  const night = pickupTime && (pickupTime >= "21:00" || pickupTime < "06:00");
  const nightSurcharge = night && (group === "airport" || group === "local") ? 50000 : 0;
  return { basePrice, nightSurcharge, total: basePrice + nightSurcharge };
}

export function transferTerms(
  route: string,
  t: {
    airportTerms: string;
    localTerms: string;
    intercityTerms: string;
    unverifiedTerms: string;
    nightTerms: string;
  },
  category?: TransferRouteCategory,
) {
  const group = transferFareGroup(route, category);
  switch (group) {
    case "airport":
      return t.airportTerms + " " + t.nightTerms;
    case "local":
      return t.localTerms + " " + t.nightTerms;
    case "intercity":
      return t.intercityTerms;
    default:
      return t.unverifiedTerms;
  }
}
