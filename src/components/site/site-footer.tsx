"use client";
import { libraryText } from "@/modules/travel/library-text";
import Link from "next/link";
import {
  useSiteData,
  useT,
  ContentText,
  ContentElement,
} from "@/components/content";
import { contactInfo, contentImageUrl } from "@/lib/content-values";
import { Children, type ReactNode } from "react";
import brand from "@/config/brand.json";
import { BuildVersion } from "./build-version";
import "./site-footer.css";

const socialLinks = [
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "youtube", label: "YouTube" },
  { key: "tiktok", label: "TikTok" },
] as const;

function ContactIcon({ name }: { name: "phone" | "mail" | "pin" }) {
  return (
    <img src={`/icons/figma-footer/${name}.svg`} alt="" className="shrink-0" />
  );
}

export function SiteFooter({
  informationLinks,
}: {
  informationLinks: ReactNode;
}) {
  const { content, locale } = useSiteData();
  const t = useT();
  const contact = contactInfo(content);
  const logo = contentImageUrl(
    content["site.logo"]?.value,
    "/images/figma/logo-mark.png",
  );
  const services = [
    { href: "/khach-san", label: t.footer.services.hotels },
    { href: "/tour-hang-ngay", label: t.footer.services.tours },
    { href: "/xe-dua-don", label: t.footer.services.transfers },
    { href: "/fast-track", label: t.footer.services.fastTrack },
    { href: "/#combo", label: t.footer.services.combos },
    { href: "/tour-hang-ngay?type=combo", label: t.footer.services.deals },
  ];
  const address = content["footer.text-026"]?.value;
  const canonicalPhone = (value: string) =>
    value.replace(/\D/g, "").replace(/^84(?=\d{9,10}$)/, "0");
  const distinctInternational =
    contact.international &&
    canonicalPhone(contact.international) !==
      canonicalPhone(contact.phone || contact.telephone || "");
  const internationalHref = contact.international
    ? `tel:${contact.international.replace(/[^+\d]/g, "")}`
    : "";
  return (
    <footer
      className="site-footer bg-background text-on-surface"
      id="lien-he"
      data-figma-node="100:2153"
    >
      <div className="site-container">
        <div className="site-footer-grid">
          <div className="site-footer-brand">
            <Link href="/" className="site-footer-brand-link">
              <span className="site-footer-logo">
                <img
                  src={logo}
                  alt={brand.name}
                  className={
                    logo === "/images/figma/logo-mark.png"
                      ? "site-footer-logo-figma"
                      : "site-footer-logo-custom"
                  }
                />
              </span>
              <span className="flex min-w-0 flex-col leading-5">
                <span className="font-extrabold uppercase">
                  <ContentText contentKey="footer.text-023" />
                </span>
                <span className="font-normal uppercase text-on-surface-variant">
                  <ContentText contentKey="footer.text-024" />
                </span>
              </span>
            </Link>
            <p className="site-footer-description">
              <ContentText contentKey="footer.text-025" />
            </p>
            <div className="site-footer-socials">
              {socialLinks.map((item) => {
                const url = /^https:\/\//i.test(contact[item.key] || "")
                  ? contact[item.key]
                  : "/lien-he";
                return (
                  <Link
                    key={item.key}
                    href={url}
                    target={url.startsWith("https:") ? "_blank" : undefined}
                    rel={
                      url.startsWith("https:")
                        ? "noopener noreferrer"
                        : undefined
                    }
                    aria-label={item.label}
                    title={item.label}
                    className="site-footer-social-link"
                  >
                    <span className="site-footer-social-tile">
                      <img src={`/icons/figma-footer/${item.key}.svg`} alt="" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
          <div className="site-footer-column">
            <h2>
              {locale === "vi" ? (
                <ContentText contentKey="footer.text-031" />
              ) : (
                t.footer.servicesTitle
              )}
            </h2>
            <ul>
              {services.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div className="site-footer-column">
            <h2>
              {locale === "vi" ? (
                <ContentText contentKey="footer.text-038" />
              ) : (
                t.footer.aboutTitle
              )}
            </h2>
            <ul>
              {Children.count(informationLinks)
                ? informationLinks
                : [
                    { href: "/lien-he", label: t.nav.contact },
                    { href: "/blog", label: t.nav.blog },
                    { href: "/yeu-thich", label: libraryText[locale][6] },
                    { href: "/tra-cuu", label: t.pages.lookupTitle },
                  ].map((item) => (
                    <li key={item.href}>
                      <Link href={item.href}>{item.label}</Link>
                    </li>
                  ))}
            </ul>
          </div>
          <div className="site-footer-column site-footer-contact">
            <h2>{t.nav.contact}</h2>
            <div className="site-footer-contact-list">
              {(contact.phone || contact.telephone) && (
                <div className="site-footer-contact-row">
                  <ContactIcon name="phone" />
                  <div className="flex min-w-0 flex-col">
                    <ContentElement contentKey="footer.attributes-001" tag="a">
                      <ContentText contentKey="footer.text-028" />
                    </ContentElement>
                    {internationalHref && distinctInternational && (
                      <a href={internationalHref} className="block">
                        {contact.international}
                      </a>
                    )}
                  </div>
                </div>
              )}
              <div className="site-footer-contact-row">
                <ContactIcon name="mail" />
                {contact.email ? (
                  <ContentElement contentKey="footer.attributes-002" tag="a">
                    <ContentText contentKey="footer.text-029" />
                  </ContentElement>
                ) : (
                  <a href={`mailto:${brand.email}`}>{brand.email}</a>
                )}
              </div>
              {typeof address === "string" && address.trim() && (
                <div className="site-footer-contact-row">
                  <ContactIcon name="pin" />
                  <span>
                    <ContentText contentKey="footer.text-026" />
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="site-footer-bottom">
          <p>
            <ContentText contentKey="footer.text-052" />
          </p>
          <BuildVersion />
        </div>
      </div>
    </footer>
  );
}
