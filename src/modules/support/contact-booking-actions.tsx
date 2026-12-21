"use client";

import { useState } from "react";
import { useSiteData, useT } from "@/components/content";
import { Icon } from "@/components/ui/icon";
import { contactInfo } from "@/lib/content-values";
import { copyText } from "./trip-summary";

export function ContactBookingActions({
  summary,
  compact = false,
  collapseSecondary = false,
}: {
  summary: string;
  compact?: boolean;
  collapseSecondary?: boolean;
}) {
  const { content } = useSiteData();
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const contact = contactInfo(content);
  const zaloHref = /^https:\/\/(?:www\.)?zalo\.me\/[a-zA-Z0-9_.-]+\/?$/.test(
    contact.zalo || "",
  )
    ? contact.zalo
    : "";
  const collapseActions = collapseSecondary && Boolean(zaloHref);
  const telDigits = (contact.telephone || contact.phone || "").replace(
    /[^\d+]/g,
    "",
  );
  const telHref = telDigits ? `tel:${telDigits}` : "";
  const hotlineLabel = contact.phone || telDigits;

  async function handleCopy() {
    const ok = await copyText(summary);
    setManualCopy(!ok);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3500);
    }
  }

  return (
    <div className={compact ? "space-y-2" : "space-y-2.5"}>
      <div className="flex flex-wrap items-center gap-2">
        {zaloHref && (
          <a
            href={zaloHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              void handleCopy();
            }}
            className={
              collapseActions
                ? "inline-flex min-h-11 items-center gap-2 text-sm font-bold text-primary hover:underline"
                : "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary bg-primary px-4 py-3 text-sm font-bold text-on-primary transition-colors hover:bg-brand-deep"
            }
          >
            <img
              src="/icons/contact/zalo.png"
              alt=""
              className="h-4 w-4 shrink-0"
            />
            {t.booking.bookViaZalo}
          </a>
        )}
        <details
          className={
            collapseActions
              ? "ml-auto text-sm text-on-surface-variant open:w-full"
              : "contents"
          }
          open={collapseActions ? undefined : true}
        >
          <summary
            className={collapseActions ? "cursor-pointer py-3" : "hidden"}
          >
            {t.common.contact}
          </summary>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void handleCopy();
              }}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border-default bg-white px-3.5 py-2 text-sm font-semibold text-on-surface transition-colors hover:border-primary hover:text-primary"
            >
              <Icon
                name={copied ? "check" : "description"}
                className="text-base"
              />
              {t.booking.copyTripInfo}
            </button>
            {collapseSecondary && telHref && (
              <a
                href={telHref}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border-default bg-white px-3.5 py-2 text-sm font-semibold text-on-surface transition-colors hover:border-primary hover:text-primary"
              >
                <Icon name="call" className="text-base text-primary" />
                {t.booking.callHotline} {hotlineLabel}
              </a>
            )}
          </div>
        </details>
      </div>
      {!zaloHref && (
        <p role="alert" className="text-sm">
          {t.booking.zaloUnavailable}
        </p>
      )}
      {manualCopy && (
        <label className="block text-sm">
          {t.booking.copyTripInfo}
          <textarea
            readOnly
            rows={5}
            value={summary}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-1 block w-full rounded-lg border border-border-default p-2"
          />
        </label>
      )}
      {copied ? (
        <p role="status" className="text-xs font-semibold text-primary">
          {t.booking.copiedTripInfo}
        </p>
      ) : (
        zaloHref &&
        !collapseSecondary && (
          <p className="text-xs text-on-surface-variant">
            {t.booking.zaloFallbackHint}
          </p>
        )
      )}
    </div>
  );
}
