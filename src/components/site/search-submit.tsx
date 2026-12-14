"use client";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { useSiteData } from "@/components/content";
import { publicUxCopy } from "./public-ux-copy";
export function SearchSubmit({
  children,
  className,
  ariaLabel,
}: {
  children: ReactNode;
  className: string;
  ariaLabel?: string;
}) {
  const { pending } = useFormStatus();
  const { locale } = useSiteData();
  return (
    <button
      type="submit"
      className={`${className} disabled:cursor-wait disabled:opacity-70`}
      aria-label={ariaLabel}
      aria-busy={pending}
      disabled={pending}
    >
      <Icon
        name={pending ? "refresh" : "search"}
        className={pending ? "text-xl motion-safe:animate-spin" : "text-xl"}
      />
      {children}
      {pending && (
        <span role="status" className="sr-only">
          {publicUxCopy[locale].loading}
        </span>
      )}
    </button>
  );
}
