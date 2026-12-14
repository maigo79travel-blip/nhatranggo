"use client";
import { useEffect, useRef, useState } from "react";
import { publicUxCopy } from "@/components/site/public-ux-copy";
import { Icon } from "@/components/ui/icon";
import { copyText } from "./trip-summary";
import Link from "next/link";
import { useSiteData, useT } from "@/components/content";
import { ContactBookingActions } from "./contact-booking-actions";

export function RequestReceipt({
  id,
  message,
  summary,
  kind,
}: {
  id: string;
  message?: string;
  summary?: string;
  kind?: "transfer" | "tour" | "hotel" | "combo";
}) {
  const t = useT();
  const { locale } = useSiteData();
  const copy = publicUxCopy[locale];
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  useEffect(() => {
    headingRef.current?.focus();
    setCopied(false);
    setManual(false);
  }, [id]);
  const heading =
    message ||
    (kind === "transfer"
      ? t.booking.transferSubmitted
      : kind === "tour"
        ? t.booking.tourSubmitted
        : locale === "vi"
          ? "Đã nhận yêu cầu"
          : t.support.status.pending);

  return (
    <section role="status" className="public-form-card space-y-4">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="scroll-mt-28 text-lg font-bold leading-snug text-on-surface"
      >
        {heading}
      </h2>
      <p className="text-sm">
        {t.booking.requestCode} <strong className="break-all">{id}</strong>
      </p>
      <button
        type="button"
        className="public-contact-link"
        onClick={async () => {
          const ok = await copyText(id);
          setCopied(ok);
          setManual(!ok);
        }}
      >
        <Icon name={copied ? "check" : "description"} size={18} />
        {copied ? copy.copied : copy.copyCode}
      </button>
      {copied && (
        <p role="status" className="text-sm text-primary">
          {copy.copied}
        </p>
      )}
      {manual && (
        <label className="block text-sm">
          {copy.manualCopy}
          <input
            readOnly
            value={id}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-2 min-h-11 w-full rounded-xl border border-border-default bg-surface p-3 text-base"
          />
        </label>
      )}
      <p className="text-sm text-on-surface-variant">
        {t.booking.saveCodeHint}
      </p>
      <ContactBookingActions summary={summary || id} compact />
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          className="public-primary-button"
          href={"/tra-cuu?id=" + encodeURIComponent(id)}
        >
          {locale === "vi" ? "Theo dõi yêu cầu" : t.pages.lookupTitle}
        </Link>
        <Link
          className="public-contact-link"
          href={"/lien-he?code=" + encodeURIComponent(id)}
        >
          {t.support.sendSupportRequest}
        </Link>
      </div>
    </section>
  );
}
