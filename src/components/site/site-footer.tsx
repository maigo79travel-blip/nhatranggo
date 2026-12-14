"use client";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { useSiteData, useT } from "@/components/content";
import { contactInfo, contentImageUrl } from "@/lib/content-values";
import { ContentText, ContentElement } from "@/components/content";
import type { ReactNode } from "react";
import brand from "@/config/brand.json";

const connectedChannels = [
  { key: "facebook", label: "Facebook", image: "/icons/contact/facebook.png" },
  { key: "zalo", label: "Zalo", image: "/icons/contact/zalo.png" },
  { key: "whatsapp", label: "WhatsApp", image: "/icons/contact/whatsapp.png" },
  { key: "telegram", label: "Telegram", image: "/icons/contact/telegram.png" },
  { key: "instagram", label: "Instagram", icon: "social-instagram" },
  { key: "youtube", label: "YouTube", icon: "social-youtube" },
  { key: "tiktok", label: "TikTok", icon: "social-tiktok" },
] as const;

export function SiteFooter({
  informationLinks,
}: {
  informationLinks: ReactNode;
}) {
  const { content, locale } = useSiteData();
  const t = useT();
  const contact = contactInfo(content);
  const activeChannels = connectedChannels
    .map((item) => ({
      ...item,
      url: contact[item.key] || ("icon" in item ? "/lien-he" : ""),
    }))
    .filter((item) => /^https:\/\//i.test(item.url) || item.url === "/lien-he");

  const serviceItems = [
    { href: "/khach-san", label: t.footer.services.hotels },
    { href: "/tour-hang-ngay", label: t.footer.services.tours },
    { href: "/xe-dua-don", label: t.footer.services.transfers },
    { href: "/fast-track", label: t.footer.services.fastTrack },
    { href: "/#combo", label: t.footer.services.combos },
    { href: "/tour-hang-ngay?type=combo", label: t.footer.services.deals },
  ];

  const supportItems = [
    { href: "/tra-cuu", label: t.pages.lookupTitle },
    { href: "/lien-he", label: t.pages.contactTitle },
    { href: "/blog", label: t.nav.blog },
  ];

  const addressValue = content["footer.text-026"]?.value;
  const hasAddress =
    typeof addressValue === "string" && addressValue.trim().length > 0;
  const internationalHref = contact.international
    ? `tel:${contact.international.replace(/[^+\d]/g, "")}`
    : "";

  return (
    <footer
      className="site-footer w-full border-t border-border-subtle/70 bg-background text-on-surface pt-10 pb-24 md:pb-8"
      id="lien-he"
    >
      <div className="site-container">
        <div className="grid grid-cols-1 gap-8 pb-10 md:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4 flex flex-col gap-4">
            <Link href="/" className="flex items-center gap-3.5 w-fit">
              <div className="h-[56px] w-[56px] rounded-xl overflow-hidden shrink-0 bg-surface-muted flex items-center justify-center shadow-sm">
                <img
                  src={contentImageUrl(
                    content["site.logo"]?.value,
                    "/images/figma/logo-mark.png",
                  )}
                  alt={brand.name}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex flex-col leading-[20px]">
                <span className="text-sm font-extrabold text-on-surface tracking-tight uppercase">
                  <ContentText contentKey="footer.text-023" />
                </span>
                <span className="text-xs font-medium text-on-surface-variant uppercase tracking-wide">
                  <ContentText contentKey="footer.text-024" />
                </span>
              </div>
            </Link>
            <p className="text-sm font-medium text-on-surface-variant leading-relaxed max-w-[300px]">
              <ContentText contentKey="footer.text-025" />
            </p>
            {activeChannels.length > 0 && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {activeChannels.map((item) => (
                  <a
                    key={item.key}
                    href={item.url}
                    target={
                      item.url.startsWith("https:") ? "_blank" : undefined
                    }
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    title={item.label}
                    className="grid h-11 w-11 place-items-center rounded-xl border border-border-subtle bg-white p-1.5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40"
                  >
                    {"image" in item ? (
                      <img
                        src={item.image}
                        alt=""
                        className="h-5 w-5 object-contain"
                      />
                    ) : (
                      <Icon name={item.icon} size={22} />
                    )}
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 flex flex-col gap-3">
            <h2 className="text-sm font-extrabold leading-[20px] text-on-surface">
              {locale === "vi" ? (
                <ContentText contentKey="footer.text-031" />
              ) : (
                t.footer.servicesTitle
              )}
            </h2>
            <ul className="flex flex-col gap-2.5 text-sm font-medium leading-[20px] text-on-surface-variant">
              {serviceItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="hover:text-primary transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 flex flex-col gap-3">
            <h2 className="text-sm font-extrabold leading-[20px] text-on-surface">
              {t.footer.supportTitle}
            </h2>
            <ul className="flex flex-col gap-2.5 text-sm font-medium leading-[20px] text-on-surface-variant">
              {supportItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="hover:text-primary transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {informationLinks}
            </ul>
          </div>

          <div className="lg:col-span-3 flex flex-col gap-3">
            <h2 className="text-sm font-extrabold leading-[20px] text-on-surface">
              {t.footer.contactTitle}
            </h2>
            <div className="flex flex-col gap-3 text-sm font-medium leading-[20px] text-on-surface-variant">
              {(contact.phone || contact.telephone) && (
                <ContentElement
                  contentKey="footer.attributes-001"
                  tag="a"
                  className="hover:text-primary transition-colors flex items-center gap-2.5"
                >
                  <Icon
                    name="call"
                    className="text-[20px] text-primary shrink-0"
                  />
                  <span>
                    {locale === "vi" ? (
                      <ContentText contentKey="footer.text-027" />
                    ) : (
                      t.footer.hotlinePrefix
                    )}{" "}
                    <strong className="text-on-surface font-semibold">
                      <ContentText contentKey="footer.text-028" />
                    </strong>
                  </span>
                </ContentElement>
              )}
              {contact.international && internationalHref && (
                <a
                  href={internationalHref}
                  className="hover:text-primary transition-colors flex items-center gap-2.5"
                >
                  <Icon
                    name="travel_explore"
                    className="text-[20px] text-primary shrink-0"
                  />
                  <span>
                    {t.footer.internationalPrefix}{" "}
                    <strong className="text-on-surface font-semibold">
                      {contact.international}
                    </strong>
                  </span>
                </a>
              )}
              {contact.email && (
                <ContentElement
                  contentKey="footer.attributes-002"
                  tag="a"
                  className="hover:text-primary transition-colors flex items-center gap-2.5"
                >
                  <Icon
                    name="mail"
                    className="text-[20px] text-primary shrink-0"
                  />
                  <span>
                    <ContentText contentKey="footer.text-029" />
                  </span>
                </ContentElement>
              )}
              {hasAddress && (
                <div className="flex items-start gap-2.5">
                  <Icon
                    name="location_on"
                    className="text-[20px] text-primary shrink-0 mt-0.5"
                  />
                  <span>
                    <ContentText contentKey="footer.text-026" />
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-border-subtle/70 pt-5 text-sm font-medium text-on-surface-variant">
          <p>
            <ContentText contentKey="footer.text-052" />
          </p>
        </div>
      </div>
    </footer>
  );
}
