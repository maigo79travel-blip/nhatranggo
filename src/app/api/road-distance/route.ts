import { errorResponse } from "@/lib/http";
import { rateLimit } from "@/lib/request-security";
import {
  routeDistanceKm,
  validCoordinates,
} from "@/modules/travel/road-distance";

function parsePoint(raw: string | null) {
  if (!raw || !/^-?[0-9]+(?:\.[0-9]+)?,-?[0-9]+(?:\.[0-9]+)?$/.test(raw))
    return null;
  const point = raw.split(",").map(Number);
  return validCoordinates(point) ? point : null;
}

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const from = parsePoint(params.get("from"));
    const to = parsePoint(params.get("to"));
    if (!from || !to)
      return Response.json({ distanceKm: null }, { status: 400 });
    await rateLimit(request, "road-distance", 60, 60);
    const base = process.env.OSRM_BASE_URL || "https://router.project-osrm.org";
    const url = new URL(
      `route/v1/driving/${from.join(",")};${to.join(",")}`,
      base.replace(/\/?$/, "/"),
    );
    url.searchParams.set("overview", "false");
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3500) });
      return Response.json({
        distanceKm: response.ok ? routeDistanceKm(await response.json()) : null,
      });
    } catch {
      return Response.json({ distanceKm: null });
    }
  } catch (error) {
    return errorResponse(error);
  }
}
