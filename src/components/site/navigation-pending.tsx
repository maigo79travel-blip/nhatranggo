"use client";
import { useLinkStatus } from "next/link";
import { useSiteData } from "@/components/content";
import { publicUxCopy } from "./public-ux-copy";
export function NavigationPending() {
  const { pending } = useLinkStatus();
  const { locale } = useSiteData();
  return pending ? (
    <span
      role="status"
      className="absolute inset-x-0 bottom-0 h-1 rounded-full bg-primary motion-safe:animate-pulse"
    >
      <span className="sr-only">{publicUxCopy[locale].loading}</span>
    </span>
  ) : null;
}
