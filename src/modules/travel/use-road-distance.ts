"use client";
import { useEffect, useState } from "react";
import type { Coordinates } from "./road-distance";

export function useRoadDistance(from?: Coordinates, to?: Coordinates) {
  const key =
    from && to
      ? new URLSearchParams({
          from: from.join(","),
          to: to.join(","),
        }).toString()
      : "";
  const [result, setResult] = useState({ key: "", km: null as number | null });
  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    void (async () => {
      let km: number | null = null;
      try {
        const response = await fetch("/api/road-distance?" + key, {
          signal: controller.signal,
        });
        if (response.ok) {
          const { distanceKm } = await response.json();
          if (typeof distanceKm === "number" && Number.isFinite(distanceKm))
            km = distanceKm;
        }
      } catch {
        // Staff can still arrange the ride when routing is unavailable.
      }
      if (!controller.signal.aborted) setResult({ key, km });
    })();
    return () => controller.abort();
  }, [key]);
  return {
    km: key && result.key === key ? result.km : null,
    pending: Boolean(key && result.key !== key),
  };
}
