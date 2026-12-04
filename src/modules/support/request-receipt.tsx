"use client";
import Link from "next/link";
import { useSiteData, useT } from "@/components/content";
import { contactInfo } from "@/lib/content-values";
import { useState } from "react";
import { contactChannels } from "./contact-channels";

export function RequestReceipt({ id }: { id: string }) {
  const t = useT();
  const { content, locale } = useSiteData();
  const [copied, setCopied] = useState(false);
  const channels = contactChannels(contactInfo(content)).filter(
    (c) => c.key === "zalo" || c.key === "facebook",
  );
  return (
    <section role="status" className="public-form-card space-y-4">
      <h2 className="text-xl font-bold">
        {locale === "vi" ? "Đã nhận yêu cầu" : t.support.status.pending}
      </h2>
      <p>
        {t.booking.requestCode} <strong className="break-all">{id}</strong>
      </p>
      <p>{t.booking.saveCodeHint}</p>
      <Link
        className="public-primary-button"
        href={"/tra-cuu?id=" + encodeURIComponent(id)}
      >
        {locale === "vi" ? "Theo dõi yêu cầu" : t.pages.lookupTitle}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <Link
          className="public-contact-link"
          href={"/lien-he?code=" + encodeURIComponent(id)}
        >
          {t.support.sendSupportRequest}
        </Link>
        {channels.map((c) => (
          <a
            className="public-contact-link"
            key={c.key}
            href={c.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(id)
                .then(() => setCopied(true))
                .catch(() => {});
            }}
          >
            {c.label}
          </a>
        ))}
      </div>
      {copied && (
        <p>
          {locale === "vi" ? "Đã sao chép mã để bạn dán vào tin nhắn." : id}
        </p>
      )}
    </section>
  );
}
