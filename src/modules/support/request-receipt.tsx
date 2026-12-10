"use client";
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
      <h2 className="text-lg font-bold leading-snug text-on-surface">{heading}</h2>
      <p className="text-sm">
        {t.booking.requestCode} <strong className="break-all">{id}</strong>
      </p>
      <p className="text-sm text-on-surface-variant">{t.booking.saveCodeHint}</p>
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
