"use client";
import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { ServiceType } from "./service-routes";
export function EmptySearchMetric({ type }: { type: ServiceType }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const previous = useRef("");
  useEffect(() => {
    if (previous.current === path + "?" + query) return;
    previous.current = path + "?" + query;
    void fetch("/api/search-metrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
      keepalive: true,
    }).catch(() => {});
  }, [type, path, query]);
  return null;
}
